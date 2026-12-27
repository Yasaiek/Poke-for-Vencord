//! Poke's voice for Discord Phoenix.
//!
//! A Sunbird plugin has no way to play a sound, so `poke.js` loads this library (Sunbird asks the user first).
//! It does two things and nothing else – no network, no files, no hooks, nothing read from Discord:
//!   poke_play  "pl_woman,70,1"        plays a built-in clip: name, volume 0-100, 1 = chime before it
//!   poke_stop                         stops it
//!   poke_open  "discord://-/…"        hands a Discord link to this very Discord (Windows may give it to another one)
//! `clips.bin` is made from ../../pokes/voices/*.ogg by tools/build_sunbird.py: 16-bit mono sound at 24 kHz.

use std::ffi::c_void;
use std::os::windows::process::CommandExt;
use std::sync::mpsc::{channel, Sender};
use std::sync::Mutex;
use std::thread::JoinHandle;

type Reply = unsafe extern "C" fn(slot: *mut c_void, bytes: *const u8, len: usize);

#[link(name = "winmm", kind = "raw-dylib")]
extern "system" {
    fn PlaySoundW(sound: *const u8, module: *mut c_void, flags: u32) -> i32;
}
const SND_ASYNC: u32 = 1;
const SND_NODEFAULT: u32 = 2;
const SND_MEMORY: u32 = 4;
const CREATE_NO_WINDOW: u32 = 0x0800_0000;

const RATE: u32 = 24_000;
static CLIPS: &[u8] = include_bytes!("../clips.bin");
/// The thread that talks to the sound system, so Discord's window never waits for it. A sound to play, or none = silence.
static PLAYER: Mutex<Option<(Sender<Option<Vec<u8>>>, JoinHandle<()>)>> = Mutex::new(None);

/// `clips.bin`: for each clip a length byte, its name, the sound's length (u32, little endian) and the sound.
fn clip(name: &str) -> Option<&'static [u8]> {
    let mut rest = CLIPS;
    while let Some((&len, tail)) = rest.split_first() {
        let (found, tail) = tail.split_at_checked(len as usize)?;
        let (size, tail) = tail.split_at_checked(4)?;
        let (sound, tail) = tail.split_at_checked(u32::from_le_bytes(size.try_into().ok()?) as usize)?;
        if found == name.as_bytes() {
            return Some(sound);
        }
        rest = tail;
    }
    None
}

/// The clips one after another as a .wav in memory, at `volume` (0-100).
fn wav(clips: &[&[u8]], volume: u32) -> Vec<u8> {
    let gap = (RATE / 8) as usize; // an eighth of a second
    let size: usize = clips.iter().map(|c| c.len() + gap * 2).sum();
    let mut out = Vec::with_capacity(44 + size);
    out.extend_from_slice(b"RIFF");
    out.extend_from_slice(&(36 + size as u32).to_le_bytes());
    out.extend_from_slice(b"WAVEfmt ");
    out.extend_from_slice(&16u32.to_le_bytes());
    out.extend_from_slice(&1u16.to_le_bytes());
    out.extend_from_slice(&1u16.to_le_bytes());
    out.extend_from_slice(&RATE.to_le_bytes());
    out.extend_from_slice(&(RATE * 2).to_le_bytes());
    out.extend_from_slice(&2u16.to_le_bytes());
    out.extend_from_slice(&16u16.to_le_bytes());
    out.extend_from_slice(b"data");
    out.extend_from_slice(&(size as u32).to_le_bytes());
    let volume = volume.min(100) as i32;
    for clip in clips {
        for s in clip.chunks_exact(2) {
            let s = i16::from_le_bytes([s[0], s[1]]) as i32 * volume / 100;
            out.extend_from_slice(&(s as i16).to_le_bytes());
        }
        out.resize(out.len() + gap * 2, 0);
    }
    out
}

fn silence() {
    // SAFETY: a null sound only stops what this process plays through PlaySound.
    unsafe { PlaySoundW(std::ptr::null(), std::ptr::null_mut(), 0) };
}

/// Plays `sound` in place of whatever plays now, or only stops that.
fn send(sound: Option<Vec<u8>>) -> bool {
    let mut player = PLAYER.lock().unwrap_or_else(|e| e.into_inner());
    if player.is_none() {
        if sound.is_none() {
            return true;
        }
        let (tx, rx) = channel::<Option<Vec<u8>>>();
        let thread = std::thread::Builder::new().name("poke-voice".into()).spawn(move || {
            let mut now; // the sound that plays has to stay in memory until the next one or silence
            while let Ok(mut next) = rx.recv() {
                while let Ok(newer) = rx.try_recv() {
                    next = newer;
                }
                silence();
                now = next;
                if let Some(sound) = &now {
                    // SAFETY: `sound` is a whole .wav and is dropped only after `silence`.
                    unsafe { PlaySoundW(sound.as_ptr(), std::ptr::null_mut(), SND_MEMORY | SND_ASYNC | SND_NODEFAULT) };
                }
            }
            silence();
        });
        match thread {
            Ok(thread) => *player = Some((tx, thread)),
            Err(_) => return false,
        }
    }
    player.as_ref().is_some_and(|(tx, _)| tx.send(sound).is_ok())
}

fn play(arg: &str) -> &'static str {
    let mut parts = arg.split(',');
    let name = parts.next().unwrap_or("");
    let volume = parts.next().and_then(|v| v.trim().parse().ok()).unwrap_or(70);
    let before = parts.next() == Some("1");
    let Some(voice) = clip(name) else { return "no such clip" };
    let mut clips = vec![voice];
    if before && name != "chime" {
        if let Some(chime) = clip("chime") {
            clips.insert(0, chime);
        }
    }
    if send(Some(wav(&clips, volume))) { "ok" } else { "no thread" }
}

/// Only Discord's own in-app links, with nothing in them a command line could misread.
fn link_ok(url: &str) -> bool {
    url.strip_prefix("discord://-/")
        .is_some_and(|path| path.len() < 200 && path.bytes().all(|b| b.is_ascii_alphanumeric() || b"/@-_".contains(&b)))
}

fn open(url: &str) -> &'static str {
    if !link_ok(url) {
        return "not a Discord link";
    }
    let Ok(exe) = std::env::current_exe() else { return "no program" };
    // Discord started with a link passes it to the window that is already open and quits.
    match std::process::Command::new(exe).arg(url).creation_flags(CREATE_NO_WINDOW).spawn() {
        Ok(_) => "ok",
        Err(_) => "could not start",
    }
}

/// Runs `work` with the text the plugin passed and sends its answer back. A panic must not reach Discord.
unsafe fn answer(arg: *const u8, len: usize, reply: Reply, slot: *mut c_void, work: fn(&str) -> &'static str) {
    let text = if arg.is_null() { &[][..] } else { std::slice::from_raw_parts(arg, len) };
    let said = std::panic::catch_unwind(|| std::str::from_utf8(text).map_or("not text", work)).unwrap_or("failed");
    reply(slot, said.as_ptr(), said.len());
}

/// # Safety
/// Called by Sunbird as its `Call` type says: `arg` holds `len` bytes, `reply` takes `slot`.
#[no_mangle]
pub unsafe extern "C" fn poke_play(arg: *const u8, len: usize, reply: Reply, slot: *mut c_void) {
    answer(arg, len, reply, slot, play);
}

/// # Safety
/// As `poke_play`.
#[no_mangle]
pub unsafe extern "C" fn poke_stop(arg: *const u8, len: usize, reply: Reply, slot: *mut c_void) {
    answer(arg, len, reply, slot, |_| if send(None) { "ok" } else { "no thread" });
}

/// # Safety
/// As `poke_play`.
#[no_mangle]
pub unsafe extern "C" fn poke_open(arg: *const u8, len: usize, reply: Reply, slot: *mut c_void) {
    answer(arg, len, reply, slot, open);
}

/// Nothing to set up: Sunbird's functions (`_api`) are not used.
#[no_mangle]
pub extern "C" fn sunbird_native_init(_api: *const c_void) -> i32 {
    0
}

#[no_mangle]
pub extern "C" fn sunbird_native_unload() {
    let _ = std::panic::catch_unwind(|| {
        let player = PLAYER.lock().unwrap_or_else(|e| e.into_inner()).take();
        if let Some((tx, thread)) = player {
            drop(tx); // ends the thread; the library must not go away under it
            let _ = thread.join();
        }
    });
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn every_clip_is_there() {
        for lang in ["pl", "en", "de", "es", "fr", "uk", "ja"] {
            for style in ["woman", "woman2", "man"] {
                let sound = clip(&format!("{lang}_{style}")).unwrap();
                assert!(sound.len() > RATE as usize && sound.len() % 2 == 0, "{lang}_{style}");
            }
        }
        assert!(clip("chime").is_some() && clip("ja_anime").is_some());
        assert!(clip("nobody").is_none() && clip("").is_none());
    }

    #[test]
    fn wav_is_whole_and_volume_works() {
        let voice = clip("pl_woman").unwrap();
        let loud = wav(&[voice], 100);
        assert_eq!(&loud[..4], b"RIFF");
        assert_eq!(u32::from_le_bytes(loud[4..8].try_into().unwrap()) as usize, loud.len() - 8);
        assert_eq!(u32::from_le_bytes(loud[40..44].try_into().unwrap()) as usize, loud.len() - 44);
        assert_eq!(&loud[44..44 + voice.len()], voice);
        let peak = |w: &[u8]| w[44..].chunks_exact(2).map(|s| (i16::from_le_bytes([s[0], s[1]]) as i32).abs()).max().unwrap();
        assert!(peak(&loud) > 3000);
        assert!((peak(&wav(&[voice], 50)) - peak(&loud) / 2).abs() <= 1);
        assert_eq!(peak(&wav(&[voice], 0)), 0);
        let two = wav(&[clip("chime").unwrap(), voice], 70);
        assert_eq!(two.len(), 44 + clip("chime").unwrap().len() + voice.len() + 2 * 2 * (RATE as usize / 8));
    }

    #[test]
    fn only_discord_links() {
        assert!(link_ok("discord://-/channels/@me/123") && link_ok("discord://-/invite/aB-1"));
        for bad in ["https://a.b", "discord://x", "discord://-/a b", "discord://-/a\"b", "discord://-/a%22", "--flag", ""] {
            assert!(!link_ok(bad), "{bad}");
        }
    }

    #[test]
    fn unknown_clip_is_said() {
        assert_eq!(play("nobody,70,0"), "no such clip");
        assert_eq!(open("https://example.com"), "not a Discord link");
    }
}
