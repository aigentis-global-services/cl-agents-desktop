//! Shape validation for the event kinds `relay_sign` signs without a dedicated
//! command route (`0`, `7`, `9`, `1984`, `9000`, `9001`, `20001`, `30030`,
//! `30177`, `30315`, `40003`, `42000`).
//!
//! Mirrors the local Node broker (`browser-host/relay-broker.mjs`) so the
//! packaged app and the broker refuse the same templates. Ported from
//! block/buzz-app 143ea39a3 (#5171), adapted to this fork's `relay.rs`.
use super::{channel_writes, hex_key};
use crate::identity::EventTemplate;
use serde_json::Value;
use std::collections::{HashMap, HashSet};
use url::Url;

pub(super) const MAX_SAFE_INTEGER: u64 = 9_007_199_254_740_991;
const MESSAGE_CONTENT_BYTES: usize = 32 * 1024;
const REPORT_CONTENT_BYTES: usize = 32_000;
const FEEDBACK_CONTENT_BYTES: usize = 32 * 1024;
const FEEDBACK_TAGS_BYTES: usize = 64 * 1024;
const AGENT_RECORD_FRAME_BYTES: usize = 64 * 1024;
const PROFILE_CONTENT_BYTES: usize = 16_000;
const STATUS_TEXT_LIMIT: usize = 100;
const EMOJI_SET_COORDINATE: &str = "buzz:custom-emoji";
const FUTURE_SKEW_SECS: u64 = 300;
const MIB: u64 = 1024 * 1024;

const EMOJI_SVG_PREFIX: &str = "data:image/svg+xml,";
const EMOJI_SVG_HEAD_PREFIX: &str = r#"<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512"><rect width="512" height="512" rx="256" fill=""#;
const EMOJI_SVG_HEAD_SUFFIX: &str =
    r#""/><text x="50%" y="56%" dominant-baseline="middle" text-anchor="middle" font-size="258">"#;
const EMOJI_SVG_TAIL: &str = "</text></svg>";

/// Kinds this module validates.
pub(super) fn covers(kind: u16) -> bool {
    matches!(
        kind,
        0 | 7 | 9 | 1984 | 9000 | 9001 | 20001 | 30030 | 30177 | 30315 | 40003 | 42000
    )
}

/// `relay` is the community origin, the only origin product-feedback media may use.
pub(super) fn validate(event: &EventTemplate, relay: &Url, now: u64) -> super::Result<()> {
    let (ok, refusal) = match event.kind {
        0 => (valid_profile(event), "Profile rejected"),
        7 | 9 | 40003 => (valid_message_template(event), "Message rejected"),
        1984 => (valid_report(event), "Report rejected"),
        9000 => (
            valid_agent_enrollment(event) || valid_channel_invite(event),
            "Agent enrollment or channel operation unavailable or invalid",
        ),
        9001 => (valid_agent_removal(event), "Agent removal invalid"),
        20001 => (valid_presence(event), "Invalid presence update"),
        30030 => (valid_emoji_set(event, now), "Emoji set rejected"),
        30177 => (valid_agent_record(event), "Malformed agent record"),
        30315 => (valid_status(event, now), "Status rejected"),
        42000 => (
            valid_product_feedback(event, relay),
            "Product feedback rejected",
        ),
        _ => (
            false,
            "This event is not supported by the packaged relay connection",
        ),
    };
    if ok {
        Ok(())
    } else {
        Err(refusal.into())
    }
}

fn valid_presence(event: &EventTemplate) -> bool {
    event.created_at <= MAX_SAFE_INTEGER
        && event.tags.is_empty()
        && matches!(event.content.as_str(), "online" | "away" | "offline")
}

fn is_custom_reaction(value: &str) -> bool {
    let Some(inner) = value.strip_prefix(':').and_then(|s| s.strip_suffix(':')) else {
        return false;
    };
    (1..=64).contains(&inner.len())
        && inner
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || b == b'_' || b == b'-')
}

fn valid_reaction_content(value: &str) -> bool {
    value.chars().count() <= 64 || is_custom_reaction(value)
}

/// Match `validMessageTemplate` in `browser-host/relay-broker.mjs`.
fn valid_message_template(event: &EventTemplate) -> bool {
    if !matches!(event.kind, 7 | 9 | 40003)
        || event.content.trim().is_empty()
        || event.content.len() > MESSAGE_CONTENT_BYTES
        || event.created_at > MAX_SAFE_INTEGER
    {
        return false;
    }
    let h_count = event
        .tags
        .iter()
        .filter(|tag| {
            tag.first().map(String::as_str) == Some("h")
                && tag.get(1).is_some_and(|value| !value.is_empty())
        })
        .count();
    if h_count != 1 {
        return false;
    }
    let references: Vec<_> = event
        .tags
        .iter()
        .filter(|tag| tag.first().map(String::as_str) == Some("e"))
        .collect();
    match event.kind {
        40003 => {
            event.content == event.content.trim()
                && references.len() == 1
                && references[0].len() == 2
                && hex_key(&references[0][1])
                && event.tags.iter().all(|tag| {
                    tag.first().is_some_and(|name| {
                        matches!(name.as_str(), "h" | "e" | "emoji" | "client-id" | "imeta")
                    })
                })
        }
        7 => {
            event.content == event.content.trim()
                && valid_reaction_content(&event.content)
                && references.len() == 1
                && references[0].len() == 2
                && hex_key(&references[0][1])
        }
        9 => {
            let canonical = |tag: &[String], marker: &str| {
                tag.len() == 4 && hex_key(&tag[1]) && tag[2].is_empty() && tag[3] == marker
            };
            match references.as_slice() {
                [] => true,
                [reply] => canonical(reply, "reply"),
                [root, reply] => {
                    canonical(root, "root") && canonical(reply, "reply") && root[1] != reply[1]
                }
                _ => false,
            }
        }
        _ => false,
    }
}

/// NIP-56 message report: exactly one author and one typed message target.
fn valid_report(event: &EventTemplate) -> bool {
    if event.kind != 1984
        || event.content != event.content.trim()
        || event.content.len() > REPORT_CONTENT_BYTES
        || event.created_at > MAX_SAFE_INTEGER
        || event.tags.len() != 2
    {
        return false;
    }
    let [author, target] = event.tags.as_slice() else {
        return false;
    };
    matches!(author.as_slice(), [p, key] if p == "p" && hex_key(key))
        && matches!(
            target.as_slice(),
            [e, id, category]
                if e == "e"
                    && hex_key(id)
                    && matches!(
                        category.as_str(),
                        "spam"
                            | "profanity"
                            | "nudity"
                            | "impersonation"
                            | "malware"
                            | "illegal"
                            | "other"
                    )
        )
}

/// Only explicit bot enrollment; never removal, role elevation or arbitrary kind-9000 tags.
fn valid_agent_enrollment(event: &EventTemplate) -> bool {
    if event.kind != 9000
        || !event.content.is_empty()
        || event.created_at > MAX_SAFE_INTEGER
        || event.tags.len() != 4
    {
        return false;
    }
    let mut seen = HashSet::with_capacity(4);
    for tag in &event.tags {
        let [name, value] = tag.as_slice() else {
            return false;
        };
        if !seen.insert(name.as_str()) {
            return false;
        }
        let ok = match name.as_str() {
            "h" | "client-id" => channel_writes::uuid(value),
            "p" => hex_key(value),
            "role" => value == "bot",
            _ => false,
        };
        if !ok {
            return false;
        }
    }
    seen.len() == 4
}

/// Channel member invitation (kind 9000): mirrors `validChannelCommand` in `browser-host/channel-commands.mjs`.
fn valid_channel_invite(event: &EventTemplate) -> bool {
    if event.kind != 9000 || !event.content.is_empty() || event.created_at > MAX_SAFE_INTEGER {
        return false;
    }
    let mut tags = event.tags.as_slice();
    let mut has_client = false;
    if let Some(last) = tags.last() {
        if last.first().map(String::as_str) == Some("client-id") {
            let [_, id] = last.as_slice() else {
                return false;
            };
            if !channel_writes::uuid(id) {
                return false;
            }
            has_client = true;
            tags = &tags[..tags.len() - 1];
        }
    }
    let mut has_migration = false;
    if let Some(last) = tags.last() {
        if last.first().map(String::as_str) == Some("migration") {
            let [_, source] = last.as_slice() else {
                return false;
            };
            if source.is_empty() {
                return false;
            }
            has_migration = true;
            tags = &tags[..tags.len() - 1];
        }
    }
    let Some(first) = tags.first() else {
        return false;
    };
    if !matches!(first.as_slice(), [name, id] if name == "h" && channel_writes::uuid(id)) {
        return false;
    }
    let rest = &tags[1..];
    let (people, role) = match rest.last() {
        Some(last) if last.first().map(String::as_str) == Some("role") => {
            (&rest[..rest.len() - 1], Some(last))
        }
        _ => (rest, None),
    };
    if people.is_empty() || people.len() > 100 {
        return false;
    }
    let mut distinct = HashSet::with_capacity(people.len());
    for tag in people {
        let [name, key] = tag.as_slice() else {
            return false;
        };
        if name != "p" || !hex_key(key) || !distinct.insert(key.as_str()) {
            return false;
        }
    }
    match role {
        None => true,
        Some(tag) => match tag.as_slice() {
            [_, value] if value == "member" || value == "guest" => true,
            [_, value] if value == "bot" => people.len() > 1 || (has_migration && has_client),
            _ => false,
        },
    }
}

/// Base Buzz agent removal (kind 9001): mirrors `validAgentRemoval` in `browser-host/relay-broker.mjs`.
fn valid_agent_removal(event: &EventTemplate) -> bool {
    if event.kind != 9001
        || !event.content.is_empty()
        || event.created_at > MAX_SAFE_INTEGER
        || event.tags.len() != 3
    {
        return false;
    }
    matches!(event.tags[0].as_slice(), [name, id] if name == "h" && channel_writes::uuid(id))
        && matches!(event.tags[1].as_slice(), [name, key] if name == "p" && hex_key(key))
        && matches!(
            event.tags[2].as_slice(),
            [name, id] if name == "client-id" && channel_writes::uuid(id)
        )
}

/// Custom emoji set (kind 30030): mirrors `validEmojiSetTemplate` in `src/features/relay/emoji.ts`.
fn valid_emoji_set(event: &EventTemplate, now: u64) -> bool {
    if event.kind != 30030
        || !event.content.is_empty()
        || event.created_at > MAX_SAFE_INTEGER
        || event.created_at > now.saturating_add(FUTURE_SKEW_SECS)
    {
        return false;
    }
    let Some((first, rest)) = event.tags.split_first() else {
        return false;
    };
    if first.as_slice() != ["d", EMOJI_SET_COORDINATE] {
        return false;
    }
    let mut codes = HashSet::with_capacity(rest.len());
    for tag in rest {
        let [name, code, url] = tag.as_slice() else {
            return false;
        };
        if name != "emoji"
            || !(1..=64).contains(&code.len())
            || !code
                .bytes()
                .all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'_' || b == b'-')
            || !codes.insert(code.as_str())
            || url.is_empty()
            || url != url.trim()
            || url.encode_utf16().count() > 2048
        {
            return false;
        }
    }
    true
}

/// Owner-signed agent record (kind 30177): mirrors `validAgentRecord` in `browser-host/relay-broker.mjs`.
fn valid_agent_record(event: &EventTemplate) -> bool {
    if event.kind != 30177 || event.created_at > MAX_SAFE_INTEGER {
        return false;
    }
    let coordinates: Vec<_> = event
        .tags
        .iter()
        .filter(|tag| tag.first().map(String::as_str) == Some("d"))
        .collect();
    if coordinates.len() != 1 || coordinates[0].len() != 2 || !hex_key(&coordinates[0][1]) {
        return false;
    }
    let frame = serde_json::json!([
        "EVENT",
        {
            "id": "0".repeat(64),
            "pubkey": "0".repeat(64),
            "created_at": event.created_at,
            "kind": event.kind,
            "tags": event.tags,
            "content": event.content,
            "sig": "0".repeat(128),
        }
    ]);
    if serde_json::to_vec(&frame).map_or(true, |bytes| bytes.len() > AGENT_RECORD_FRAME_BYTES) {
        return false;
    }
    let Ok(Value::Object(body)) = serde_json::from_str::<Value>(&event.content) else {
        return false;
    };
    body.get("name")
        .and_then(Value::as_str)
        .is_some_and(|name| !name.trim().is_empty())
        && body
            .get("parallelism")
            .and_then(Value::as_u64)
            .is_some_and(|n| n <= MAX_SAFE_INTEGER)
        && body.get("respond_to").and_then(Value::as_str).is_some()
}

/// NIP-38 general user status (kind 30315): mirrors `validStatusTemplate` in `browser-host/user-status.mjs`.
fn valid_status(event: &EventTemplate, now: u64) -> bool {
    if event.kind != 30315
        || event.created_at > MAX_SAFE_INTEGER
        || event.created_at > now.saturating_add(FUTURE_SKEW_SECS)
        || event.tags.len() > 3
    {
        return false;
    }
    let mut keys = HashSet::with_capacity(event.tags.len());
    let mut has_general = false;
    let mut emoji_val: Option<&str> = None;
    let mut emoji_url: Option<&str> = None;
    let mut expiration: Option<&str> = None;
    for tag in &event.tags {
        let Some(key) = tag.first().map(String::as_str) else {
            return false;
        };
        if !matches!(key, "d" | "emoji" | "expiration") || !keys.insert(key) {
            return false;
        }
        match tag.as_slice() {
            [k, value] if k == "d" => {
                if value == "general" {
                    has_general = true;
                }
            }
            [k, value] if k == "emoji" => {
                emoji_val = Some(value.as_str());
            }
            [k, value, url] if k == "emoji" => {
                emoji_val = Some(value.as_str());
                emoji_url = Some(url.as_str());
            }
            [k, value] if k == "expiration" => {
                expiration = Some(value.as_str());
            }
            _ => return false,
        }
    }
    if !has_general {
        return false;
    }
    let emoji_text = emoji_val.unwrap_or("");
    if event.content.encode_utf16().count() > STATUS_TEXT_LIMIT
        || emoji_text.encode_utf16().count() > STATUS_TEXT_LIMIT
        || event.content.contains(['\r', '\n'])
        || emoji_text.contains(['\r', '\n'])
    {
        return false;
    }
    if let Some(val) = emoji_val {
        if val.trim().is_empty() {
            return false;
        }
        if let Some(url) = emoji_url {
            if !valid_status_emoji_url(val, url) {
                return false;
            }
        }
    }
    if let Some(exp) = expiration {
        if exp.is_empty()
            || !exp.bytes().all(|b| b.is_ascii_digit())
            || exp.parse::<u64>().map_or(true, |n| n > MAX_SAFE_INTEGER)
        {
            return false;
        }
    }
    // Clearing is a durable replacement without an expiration.
    !event.content.trim().is_empty() || emoji_val.is_some() || expiration.is_none()
}

fn valid_status_emoji_url(emoji: &str, url: &str) -> bool {
    if !is_custom_reaction(emoji) || url != url.trim() || url.encode_utf16().count() > 2048 {
        return false;
    }
    let lower = url.as_bytes();
    let rest = if lower.len() >= 8 && lower[..8].eq_ignore_ascii_case(b"https://") {
        &url[8..]
    } else if lower.len() >= 7 && lower[..7].eq_ignore_ascii_case(b"http://") {
        &url[7..]
    } else {
        return false;
    };
    rest.chars().next().is_some_and(|c| !c.is_whitespace())
}

/// Product feedback (kind 42000): mirrors `validProductFeedback` in `browser-host/relay-broker.mjs`.
fn valid_product_feedback(event: &EventTemplate, media_origin: &Url) -> bool {
    if event.kind != 42000
        || event.content.trim().is_empty()
        || event.content.len() > FEEDBACK_CONTENT_BYTES
        || event.created_at > MAX_SAFE_INTEGER
    {
        return false;
    }
    if !event
        .tags
        .iter()
        .all(|tag| match tag.first().map(String::as_str) {
            Some("imeta") => tag.len() >= 6,
            Some("category" | "client-id") => tag.len() == 2,
            _ => false,
        })
    {
        return false;
    }
    if serde_json::to_vec(&event.tags).map_or(true, |bytes| bytes.len() > FEEDBACK_TAGS_BYTES) {
        return false;
    }
    let categories: Vec<_> = event
        .tags
        .iter()
        .filter(|tag| tag[0] == "category")
        .collect();
    if categories.len() > 1
        || categories
            .first()
            .is_some_and(|tag| !matches!(tag[1].as_str(), "bug" | "praise" | "needs-work"))
    {
        return false;
    }
    for tag in event.tags.iter().filter(|tag| tag[0] == "imeta") {
        let mut fields = HashMap::new();
        for part in &tag[1..] {
            let Some((key, value)) = part.split_once(' ') else {
                return false;
            };
            if key.is_empty() || fields.insert(key, value).is_some() {
                return false;
            }
        }
        let (Some(&url_str), Some(&mime), Some(&size_str), Some(&sha256), Some(&filename)) = (
            fields.get("url"),
            fields.get("m"),
            fields.get("size"),
            fields.get("x"),
            fields.get("filename"),
        ) else {
            return false;
        };
        if filename.is_empty()
            || filename.contains(['/', '\\'])
            || filename.len() > 255
            || filename
                .chars()
                .any(|c| (c as u32) < 32 || (c as u32) == 127)
            || !hex_key(sha256)
            || !matches!(
                mime,
                "image/jpeg"
                    | "image/png"
                    | "image/gif"
                    | "image/webp"
                    | "application/octet-stream"
                    | "text/plain"
            )
            || size_str.is_empty()
            || size_str.starts_with('0')
            || !size_str.bytes().all(|b| b.is_ascii_digit())
        {
            return false;
        }
        let Ok(size) = size_str.parse::<u64>() else {
            return false;
        };
        let limit = match mime {
            "image/gif" => 10 * MIB,
            m if m.starts_with("image/") => 50 * MIB,
            _ => 100 * MIB,
        };
        if size < 1 || size > limit {
            return false;
        }
        let Ok(parsed) = media_origin.join(url_str) else {
            return false;
        };
        if parsed.origin() != media_origin.origin()
            || !parsed.username().is_empty()
            || parsed.password().is_some()
            || parsed.query().is_some()
            || parsed.fragment().is_some()
        {
            return false;
        }
        let Some(rest) = parsed.path().strip_prefix("/media/") else {
            return false;
        };
        let extension = if rest == sha256 {
            None
        } else if let Some(ext) = rest.strip_prefix(sha256).and_then(|s| s.strip_prefix('.')) {
            if (1..=8).contains(&ext.len())
                && ext
                    .bytes()
                    .all(|b| b.is_ascii_lowercase() || b.is_ascii_digit())
            {
                Some(ext)
            } else {
                return false;
            }
        } else {
            return false;
        };
        let expected_ext = match mime {
            "image/jpeg" => Some("jpg"),
            "image/png" => Some("png"),
            "image/gif" => Some("gif"),
            "image/webp" => Some("webp"),
            _ => None,
        };
        if expected_ext.is_some() && extension != expected_ext {
            return false;
        }
    }
    true
}

/// Profile metadata (kind 0): mirrors the profile save policy in `native-api.ts` and `relay-broker.mjs`.
fn valid_profile(event: &EventTemplate) -> bool {
    if event.kind != 0
        || event.created_at > MAX_SAFE_INTEGER
        || !event.tags.is_empty()
        || event.content.len() > PROFILE_CONTENT_BYTES
    {
        return false;
    }
    let Ok(Value::Object(body)) = serde_json::from_str::<Value>(&event.content) else {
        return false;
    };
    let Some(name) = body.get("name").and_then(Value::as_str) else {
        return false;
    };
    if name.trim().is_empty() || name.encode_utf16().count() > 100 {
        return false;
    }
    if let Some(picture) = body.get("picture") {
        if !picture.is_null() && !picture.as_str().is_some_and(valid_profile_picture) {
            return false;
        }
    }
    if let Some(about) = body.get("about") {
        if !about.is_null()
            && !about
                .as_str()
                .is_some_and(|s| s.encode_utf16().count() <= 500)
        {
            return false;
        }
    }
    true
}

fn valid_profile_picture(value: &str) -> bool {
    if value.is_empty() || legacy_emoji_picture(value.trim()) {
        return true;
    }
    if value.encode_utf16().count() > 2048 {
        return false;
    }
    Url::parse(value).is_ok_and(|url| {
        url.scheme() == "https" && url.username().is_empty() && url.password().is_none()
    })
}

fn percent_decode(input: &str) -> Option<String> {
    let bytes = input.as_bytes();
    let mut out = Vec::with_capacity(bytes.len());
    let mut i = 0;
    while i < bytes.len() {
        if bytes[i] == b'%' {
            if i + 2 >= bytes.len()
                || !bytes[i + 1].is_ascii_hexdigit()
                || !bytes[i + 2].is_ascii_hexdigit()
            {
                return None;
            }
            let hex = std::str::from_utf8(&bytes[i + 1..i + 3]).ok()?;
            let byte = u8::from_str_radix(hex, 16).ok()?;
            out.push(byte);
            i += 3;
        } else {
            out.push(bytes[i]);
            i += 1;
        }
    }
    String::from_utf8(out).ok()
}

fn legacy_emoji_picture(picture: &str) -> bool {
    let Some(encoded) = picture.strip_prefix(EMOJI_SVG_PREFIX) else {
        return false;
    };
    if picture.encode_utf16().count() > 16_384 {
        return false;
    }
    let Some(svg) = percent_decode(encoded) else {
        return false;
    };
    let Some(after_prefix) = svg.strip_prefix(EMOJI_SVG_HEAD_PREFIX) else {
        return false;
    };
    let Some(color) = after_prefix.get(..7) else {
        return false;
    };
    if !color.starts_with('#') || !color[1..].bytes().all(|b| b.is_ascii_hexdigit()) {
        return false;
    }
    let Some(after_head) = after_prefix[7..].strip_prefix(EMOJI_SVG_HEAD_SUFFIX) else {
        return false;
    };
    let Some(text) = after_head.strip_suffix(EMOJI_SVG_TAIL) else {
        return false;
    };
    let mut tokens = 0usize;
    let mut rest = text;
    while !rest.is_empty() {
        if let Some(next) = rest
            .strip_prefix("&amp;")
            .or_else(|| rest.strip_prefix("&lt;"))
            .or_else(|| rest.strip_prefix("&gt;"))
        {
            rest = next;
        } else {
            let mut chars = rest.chars();
            let ch = chars.next().unwrap();
            if matches!(ch, '<' | '>' | '&') {
                return false;
            }
            rest = chars.as_str();
        }
        tokens += 1;
        if tokens > 384 {
            return false;
        }
    }
    if tokens == 0 {
        return false;
    }
    let emoji = text
        .replace("&gt;", ">")
        .replace("&lt;", "<")
        .replace("&amp;", "&");
    emoji.encode_utf16().count() <= 64
}

#[cfg(test)]
mod tests {
    use super::*;

    const COMMUNITY: &str = "https://relay.example";
    const NOW: u64 = 1_700_000_000;
    const CHAN: &str = "11111111-1111-4111-8111-111111111111";
    const CLIENT: &str = "22222222-2222-4222-8222-222222222222";

    fn hex(ch: char) -> String {
        ch.to_string().repeat(64)
    }

    fn ev(kind: u16, created_at: u64, content: &str, tags: Vec<Vec<String>>) -> EventTemplate {
        EventTemplate {
            kind,
            created_at,
            content: content.into(),
            tags,
        }
    }

    fn tag(parts: &[&str]) -> Vec<String> {
        parts.iter().map(|s| (*s).to_string()).collect()
    }

    #[test]
    fn messages_reactions_and_edits_require_channel_and_canonical_refs() {
        let a = hex('a');
        let b = hex('b');
        // 10,922 3-byte CJK chars = 32,766 UTF-8 bytes (above 32,000, within 32 KiB outbox budget).
        let max_cjk = "あ".repeat(10_922);
        let over_cjk = "あ".repeat(10_923);
        for valid in [
            ev(9, NOW, "hello", vec![tag(&["h", CHAN])]),
            ev(9, NOW, &max_cjk, vec![tag(&["h", CHAN])]),
            ev(
                9,
                NOW,
                "nested",
                vec![
                    tag(&["h", CHAN]),
                    tag(&["e", &a, "", "root"]),
                    tag(&["e", &b, "", "reply"]),
                ],
            ),
            ev(7, NOW, "+", vec![tag(&["h", CHAN]), tag(&["e", &a])]),
            ev(
                7,
                NOW,
                &format!(":{}:", "a".repeat(64)),
                vec![tag(&["h", CHAN]), tag(&["e", &a])],
            ),
            ev(
                40003,
                NOW,
                "edited",
                vec![
                    tag(&["h", CHAN]),
                    tag(&["e", &a]),
                    tag(&["client-id", CLIENT]),
                ],
            ),
            ev(
                40003,
                NOW,
                &max_cjk,
                vec![tag(&["h", CHAN]), tag(&["e", &a])],
            ),
        ] {
            assert!(super::super::validate_event_at(COMMUNITY, &valid, NOW).is_ok());
        }
        for invalid in [
            ev(9, NOW, "   ", vec![tag(&["h", CHAN])]),
            ev(9, NOW, &over_cjk, vec![tag(&["h", CHAN])]),
            ev(9, NOW, "orphan", vec![]),
            ev(
                9,
                NOW,
                "reversed",
                vec![
                    tag(&["h", CHAN]),
                    tag(&["e", &b, "", "reply"]),
                    tag(&["e", &a, "", "root"]),
                ],
            ),
            ev(7, NOW, " + ", vec![tag(&["h", CHAN]), tag(&["e", &a])]),
            ev(7, NOW, "+", vec![tag(&["h", CHAN])]),
            ev(
                40003,
                NOW,
                "edited",
                vec![tag(&["h", CHAN]), tag(&["e", &a]), tag(&["p", &b])],
            ),
            ev(
                40003,
                NOW,
                &over_cjk,
                vec![tag(&["h", CHAN]), tag(&["e", &a])],
            ),
        ] {
            assert!(super::super::validate_event_at(COMMUNITY, &invalid, NOW).is_err());
        }
    }

    #[test]
    fn channel_membership_and_agent_enrollment_reject_admin_elevation() {
        let a = hex('a');
        let b = hex('b');
        for valid in [
            ev(
                9000,
                NOW,
                "",
                vec![
                    tag(&["h", CHAN]),
                    tag(&["p", &a]),
                    tag(&["role", "bot"]),
                    tag(&["client-id", CLIENT]),
                ],
            ),
            ev(
                9000,
                NOW,
                "",
                vec![tag(&["h", CHAN]), tag(&["p", &a]), tag(&["role", "guest"])],
            ),
            ev(
                9000,
                NOW,
                "",
                vec![
                    tag(&["h", CHAN]),
                    tag(&["p", &a]),
                    tag(&["p", &b]),
                    tag(&["role", "bot"]),
                ],
            ),
            ev(
                9000,
                NOW,
                "",
                vec![
                    tag(&["h", CHAN]),
                    tag(&["p", &a]),
                    tag(&["role", "bot"]),
                    tag(&["migration", "slack"]),
                    tag(&["client-id", CLIENT]),
                ],
            ),
            ev(
                9001,
                NOW,
                "",
                vec![
                    tag(&["h", CHAN]),
                    tag(&["p", &a]),
                    tag(&["client-id", CLIENT]),
                ],
            ),
        ] {
            assert!(super::super::validate_event_at(COMMUNITY, &valid, NOW).is_ok());
        }
        for invalid in [
            ev(
                9000,
                NOW,
                "",
                vec![tag(&["h", CHAN]), tag(&["p", &a]), tag(&["role", "admin"])],
            ),
            ev(
                9000,
                NOW,
                "",
                vec![
                    tag(&["h", CHAN]),
                    tag(&["p", &a]),
                    tag(&["role", "admin"]),
                    tag(&["client-id", CLIENT]),
                ],
            ),
            ev(
                9000,
                NOW,
                "",
                vec![tag(&["h", CHAN]), tag(&["p", &a]), tag(&["role", "bot"])],
            ),
            ev(
                9000,
                NOW,
                "",
                vec![
                    tag(&["h", CHAN]),
                    tag(&["p", &a]),
                    tag(&["role", "bot"]),
                    tag(&["migration", "slack"]),
                ],
            ),
            ev(
                9000,
                NOW,
                "",
                vec![tag(&["h", CHAN]), tag(&["p", &a]), tag(&["p", &a])],
            ),
            ev(9001, NOW, "", vec![tag(&["h", CHAN]), tag(&["p", &a])]),
        ] {
            assert!(super::super::validate_event_at(COMMUNITY, &invalid, NOW).is_err());
        }
    }

    #[test]
    fn profile_presence_status_emoji_and_agent_records_enforce_shapes() {
        let a = hex('a');
        let legacy_svg = "data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%22512%22%20height%3D%22512%22%20viewBox%3D%220%200%20512%20512%22%3E%3Crect%20width%3D%22512%22%20height%3D%22512%22%20rx%3D%22256%22%20fill%3D%22%23112233%22%2F%3E%3Ctext%20x%3D%2250%25%22%20y%3D%2256%25%22%20dominant-baseline%3D%22middle%22%20text-anchor%3D%22middle%22%20font-size%3D%22258%22%3E%F0%9F%90%9D%3C%2Ftext%3E%3C%2Fsvg%3E";
        for valid in [
            ev(
                0,
                NOW,
                r#"{"name":"Ada","picture":"https://relay.example/media/avatar.png","about":"Engineer"}"#,
                vec![],
            ),
            ev(
                0,
                NOW,
                &format!(r#"{{"name":"Ada","picture":"{legacy_svg}"}}"#),
                vec![],
            ),
            ev(20001, NOW, "online", vec![]),
            ev(
                30030,
                NOW + 300,
                "",
                vec![
                    tag(&["d", "buzz:custom-emoji"]),
                    tag(&[
                        "emoji",
                        "party_blob",
                        "https://relay.example/media/party.png",
                    ]),
                ],
            ),
            ev(
                30177,
                NOW,
                r#"{"name":"Builder","parallelism":2,"respond_to":"owner-only"}"#,
                vec![tag(&["d", &a])],
            ),
            ev(
                30315,
                NOW,
                "In a meeting",
                vec![
                    tag(&["d", "general"]),
                    tag(&["emoji", ":focus:", "https://relay.example/media/focus.png"]),
                    tag(&["expiration", "1700003600"]),
                ],
            ),
            ev(30315, NOW, "", vec![tag(&["d", "general"])]),
        ] {
            assert!(super::super::validate_event_at(COMMUNITY, &valid, NOW).is_ok());
        }
        for invalid in [
            ev(
                0,
                NOW,
                r#"{"name":"Ada","picture":"http://relay.example/a.png"}"#,
                vec![],
            ),
            ev(
                0,
                NOW,
                r#"{"name":"Ada","picture":"data:image/svg+xml,%3Csvg%3E%3Cscript%3E%3C%2Fscript%3E%3C%2Fsvg%3E"}"#,
                vec![],
            ),
            ev(
                0,
                NOW,
                &format!(
                    r#"{{"name":"Ada","picture":"{}"}}"#,
                    legacy_svg.replace("%F0%9F%90%9D", "%+f")
                ),
                vec![],
            ),
            ev(0, NOW, r#"{"name":"Ada"}"#, vec![tag(&["p", &a])]),
            ev(20001, NOW, "busy", vec![]),
            ev(20001, NOW, "away", vec![tag(&["h", CHAN])]),
            ev(30030, NOW + 301, "", vec![tag(&["d", "buzz:custom-emoji"])]),
            ev(
                30030,
                NOW,
                "",
                vec![
                    tag(&["d", "buzz:custom-emoji"]),
                    tag(&["emoji", "Party", "https://relay.example/media/party.png"]),
                ],
            ),
            ev(
                30177,
                NOW,
                r#"{"name":"Builder","parallelism":2}"#,
                vec![tag(&["d", &a])],
            ),
            ev(
                30177,
                NOW,
                r#"{"name":"Builder","parallelism":2,"respond_to":"owner-only"}"#,
                vec![tag(&["d", "not-hex"])],
            ),
            ev(
                30315,
                NOW,
                "",
                vec![tag(&["d", "general"]), tag(&["expiration", "1700003600"])],
            ),
            ev(30315, NOW, "line 1\nline 2", vec![tag(&["d", "general"])]),
            ev(30315, NOW, "music", vec![tag(&["d", "music"])]),
            ev(30315, NOW + 301, "soon", vec![tag(&["d", "general"])]),
        ] {
            assert!(super::super::validate_event_at(COMMUNITY, &invalid, NOW).is_err());
        }
    }

    #[test]
    fn reports_and_product_feedback_validate_targets_and_same_origin_media() {
        let a = hex('a');
        let b = hex('b');
        let valid_imeta = vec![
            "imeta".to_string(),
            format!("url https://relay.example/media/{b}.png"),
            "m image/png".to_string(),
            "size 1234".to_string(),
            format!("x {b}"),
            "filename screenshot.png".to_string(),
        ];
        let wrong_ext = vec![
            "imeta".to_string(),
            format!("url https://relay.example/media/{b}.jpg"),
            "m image/png".to_string(),
            "size 1234".to_string(),
            format!("x {b}"),
            "filename screenshot.png".to_string(),
        ];
        let foreign_origin = vec![
            "imeta".to_string(),
            format!("url https://evil.example/media/{b}.png"),
            "m image/png".to_string(),
            "size 1234".to_string(),
            format!("x {b}"),
            "filename screenshot.png".to_string(),
        ];
        for valid in [
            ev(
                1984,
                NOW,
                "spam",
                vec![tag(&["p", &a]), tag(&["e", &b, "spam"])],
            ),
            ev(
                42000,
                NOW,
                "Composer scrolled past the bottom.",
                vec![
                    tag(&["category", "bug"]),
                    tag(&["client-id", CLIENT]),
                    valid_imeta,
                ],
            ),
        ] {
            assert!(super::super::validate_event_at(COMMUNITY, &valid, NOW).is_ok());
        }
        for invalid in [
            ev(
                1984,
                NOW,
                "bad",
                vec![tag(&["p", &a]), tag(&["e", &b, "off-topic"])],
            ),
            ev(42000, NOW, "Bad extension", vec![wrong_ext]),
            ev(42000, NOW, "Wrong origin", vec![foreign_origin]),
            ev(42000, NOW, "Bad cat", vec![tag(&["category", "feature"])]),
            ev(
                42000,
                NOW,
                "Duplicate imeta key",
                vec![vec![
                    "imeta".to_string(),
                    format!("url https://relay.example/media/{b}.png"),
                    "m image/png".to_string(),
                    "m image/png".to_string(),
                    "size 1234".to_string(),
                    format!("x {b}"),
                    "filename screenshot.png".to_string(),
                ]],
            ),
            ev(
                42000,
                NOW,
                "Zero size",
                vec![vec![
                    "imeta".to_string(),
                    format!("url https://relay.example/media/{b}.png"),
                    "m image/png".to_string(),
                    "size 0".to_string(),
                    format!("x {b}"),
                    "filename screenshot.png".to_string(),
                ]],
            ),
            ev(
                42000,
                NOW,
                "Leading zero size",
                vec![vec![
                    "imeta".to_string(),
                    format!("url https://relay.example/media/{b}.png"),
                    "m image/png".to_string(),
                    "size 0123".to_string(),
                    format!("x {b}"),
                    "filename screenshot.png".to_string(),
                ]],
            ),
            ev(
                42000,
                NOW,
                "Oversized gif",
                vec![vec![
                    "imeta".to_string(),
                    format!("url https://relay.example/media/{b}.gif"),
                    "m image/gif".to_string(),
                    format!("size {}", 10 * MIB + 1),
                    format!("x {b}"),
                    "filename clip.gif".to_string(),
                ]],
            ),
            ev(
                42000,
                NOW,
                "Oversized png",
                vec![vec![
                    "imeta".to_string(),
                    format!("url https://relay.example/media/{b}.png"),
                    "m image/png".to_string(),
                    format!("size {}", 50 * MIB + 1),
                    format!("x {b}"),
                    "filename huge.png".to_string(),
                ]],
            ),
            ev(
                42000,
                NOW,
                "Path separator filename",
                vec![vec![
                    "imeta".to_string(),
                    format!("url https://relay.example/media/{b}.png"),
                    "m image/png".to_string(),
                    "size 1234".to_string(),
                    format!("x {b}"),
                    "filename dir/shot.png".to_string(),
                ]],
            ),
            ev(
                42000,
                NOW,
                "Control char filename",
                vec![vec![
                    "imeta".to_string(),
                    format!("url https://relay.example/media/{b}.png"),
                    "m image/png".to_string(),
                    "size 1234".to_string(),
                    format!("x {b}"),
                    "filename bad\x01.png".to_string(),
                ]],
            ),
            ev(
                42000,
                NOW,
                "Overlong filename",
                vec![vec![
                    "imeta".to_string(),
                    format!("url https://relay.example/media/{b}.png"),
                    "m image/png".to_string(),
                    "size 1234".to_string(),
                    format!("x {b}"),
                    format!("filename {}.png", "a".repeat(252)),
                ]],
            ),
        ] {
            assert!(super::super::validate_event_at(COMMUNITY, &invalid, NOW).is_err());
        }
    }

    #[test]
    fn channel_creation_and_artifacts_enforce_safe_integer_timestamps() {
        let mut creation = ev(
            9007,
            MAX_SAFE_INTEGER,
            "",
            vec![
                tag(&["h", CHAN]),
                tag(&["name", "engineering"]),
                tag(&["visibility", "open"]),
                tag(&["channel_type", "stream"]),
            ],
        );
        assert!(super::super::validate_event_at(COMMUNITY, &creation, NOW).is_ok());
        creation.created_at = MAX_SAFE_INTEGER + 1;
        assert!(super::super::validate_event_at(COMMUNITY, &creation, NOW).is_err());

        let mut artifact = ev(
            45010,
            MAX_SAFE_INTEGER,
            r#"{"version":1}"#,
            vec![tag(&["ar", "1"]), tag(&["d", CHAN])],
        );
        assert!(super::super::validate_event_at(COMMUNITY, &artifact, NOW).is_ok());
        artifact.created_at = MAX_SAFE_INTEGER + 1;
        assert!(super::super::validate_event_at(COMMUNITY, &artifact, NOW).is_err());
    }
}
