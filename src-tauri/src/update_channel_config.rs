use serde::{Deserialize, Serialize};

#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
pub(crate) struct Channel {
    pub(crate) id: String,
    pub(crate) label: String,
    #[serde(skip_serializing)]
    pub(crate) endpoint: String,
    /// The sign-in server (Builderlab origin) whose builds this channel is for.
    /// Unbound channels are for every build without a bound channel of its own.
    #[serde(default, rename = "identityOrigin", skip_serializing)]
    pub(crate) identity_origin: Option<String>,
}

#[derive(Clone, Debug, Serialize)]
pub(crate) struct Config {
    pub(crate) channels: Vec<Channel>,
    pub(crate) default: String,
}

/// The legacy endpoint names the default channel, so existing release inputs
/// still choose the first feed used by a fresh install.
pub(crate) fn parse(
    raw: Option<&str>,
    endpoint: Option<&str>,
    has_key: bool,
) -> Result<Option<Config>, String> {
    let Some(raw) = raw.filter(|value| !value.trim().is_empty()) else {
        return Ok(None);
    };
    let channels = catalog(raw)?;
    if channels.is_empty() || !has_key {
        return Err(INVALID.into());
    }
    let default = channels
        .iter()
        .find(|channel| Some(channel.endpoint.as_str()) == endpoint)
        .ok_or(INVALID)?
        .id
        .clone();
    Ok(Some(Config { channels, default }))
}

const INVALID: &str = "COLMENIS_UPDATER_CHANNELS needs unique channel IDs, labels and HTTPS endpoints, including COLMENIS_UPDATER_ENDPOINT, HTTPS identityOrigin values, a channel for the build's sign-in server, plus COLMENIS_UPDATER_PUBLIC_KEY";

/// The channels of `COLMENIS_UPDATER_CHANNELS` this build may use, as the JSON the
/// native build compiles in. A channel bound to the build's sign-in server
/// (`builderlab`, the first compiled Builderlab origin) is offered alone with
/// the other bound ones, so a build for one deployment never installs another
/// deployment's builds; otherwise only the unbound channels are offered.
#[allow(dead_code)] // Called by build.rs.
pub(crate) fn offered(
    raw: Option<&str>,
    builderlab: Option<&str>,
) -> Result<Option<String>, String> {
    let Some(raw) = raw.filter(|value| !value.trim().is_empty()) else {
        return Ok(None);
    };
    let channels = catalog(raw)?;
    let bound = channels.iter().any(|channel| {
        channel.identity_origin.is_some() && channel.identity_origin.as_deref() == builderlab
    });
    let offered: Vec<_> = channels
        .into_iter()
        .filter(|channel| {
            if bound {
                channel.identity_origin.as_deref() == builderlab
            } else {
                channel.identity_origin.is_none()
            }
        })
        .map(|channel| {
            let mut entry = serde_json::json!({
                "id": channel.id,
                "label": channel.label,
                "endpoint": channel.endpoint,
            });
            if let Some(origin) = channel.identity_origin {
                entry["identityOrigin"] = origin.into();
            }
            entry
        })
        .collect();
    Ok(Some(serde_json::Value::from(offered).to_string()))
}

fn catalog(raw: &str) -> Result<Vec<Channel>, String> {
    let invalid = INVALID;
    let channels: Vec<Channel> = serde_json::from_str(raw).map_err(|_| invalid)?;
    for (index, channel) in channels.iter().enumerate() {
        let url = url::Url::parse(&channel.endpoint).map_err(|_| invalid)?;
        if channel.id.is_empty()
            || !channel
                .id
                .bytes()
                .all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || c == b'-')
            || channel.label.trim().is_empty()
            || channel.label.trim() != channel.label
            || url.scheme() != "https"
            || url.host_str().is_none()
            || !url.username().is_empty()
            || url.password().is_some()
            || url.fragment().is_some()
            || channels[..index].iter().any(|other| {
                other.id == channel.id
                    || other.label == channel.label
                    || other.endpoint == channel.endpoint
            })
        {
            return Err(invalid.into());
        }
        if let Some(origin) = &channel.identity_origin {
            let url = url::Url::parse(origin).map_err(|_| invalid)?;
            if url.scheme() != "https" || url.origin().ascii_serialization() != *origin {
                return Err(invalid.into());
            }
        }
    }
    Ok(channels)
}

#[cfg(test)]
mod tests {
    use super::*;

    const CHANNELS: &str = r#"[
        {"id":"stable","label":"Stable","endpoint":"https://updates.example.org/stable.json"},
        {"id":"beta","label":"Beta","endpoint":"https://updates.example.org/beta.json"}
    ]"#;

    #[test]
    fn legacy_builds_keep_their_fixed_feed() {
        for raw in [None, Some(""), Some(" ")] {
            assert!(parse(raw, None, false).unwrap().is_none());
        }
    }

    #[test]
    fn default_follows_the_compiled_feed_and_ipc_exposes_only_ids_and_labels() {
        let config = parse(
            Some(CHANNELS),
            Some("https://updates.example.org/beta.json"),
            true,
        )
        .unwrap()
        .unwrap();
        assert_eq!(
            serde_json::to_value(config).unwrap(),
            serde_json::json!({
                "default":"beta",
                "channels":[{"id":"stable","label":"Stable"},{"id":"beta","label":"Beta"}]
            })
        );
    }

    const CATALOG: &str = r#"[
        {"id":"stable","label":"Stable","endpoint":"https://updates.example.org/stable.json"},
        {"id":"preview","label":"Preview","endpoint":"https://updates.example.org/preview.json"},
        {"id":"dev","label":"Dev","endpoint":"https://updates.example.org/dev.json","identityOrigin":"https://identity.dev.example.org"}
    ]"#;

    fn offered_ids(builderlab: Option<&str>) -> Vec<String> {
        let offered = offered(Some(CATALOG), builderlab).unwrap().unwrap();
        let channels: Vec<serde_json::Value> = serde_json::from_str(&offered).unwrap();
        channels
            .iter()
            .map(|channel| channel["id"].as_str().unwrap().to_owned())
            .collect()
    }

    #[test]
    fn a_build_is_offered_only_the_channels_of_its_sign_in_server() {
        assert_eq!(
            offered_ids(Some("https://identity.dev.example.org")),
            ["dev"]
        );
        for builderlab in [Some("https://identity.example.org"), None] {
            assert_eq!(offered_ids(builderlab), ["stable", "preview"]);
        }
        let dev = offered(Some(CATALOG), Some("https://identity.dev.example.org"))
            .unwrap()
            .unwrap();
        let config = parse(
            Some(&dev),
            Some("https://updates.example.org/dev.json"),
            true,
        )
        .unwrap()
        .unwrap();
        assert_eq!(config.default, "dev");
        assert_eq!(
            config.channels[0].endpoint,
            "https://updates.example.org/dev.json"
        );
        // A dev build can never default to, or be switched to, another build's feed.
        assert!(parse(
            Some(&dev),
            Some("https://updates.example.org/stable.json"),
            true
        )
        .is_err());
        assert!(offered(None, Some("https://identity.dev.example.org"))
            .unwrap()
            .is_none());
    }

    #[test]
    fn rejects_a_channel_bound_to_an_unusable_sign_in_server() {
        for origin in [
            "http://identity.dev.example.org",
            "https://identity.dev.example.org/path",
            "identity.dev.example.org",
        ] {
            let mut data: serde_json::Value = serde_json::from_str(CATALOG).unwrap();
            data[2]["identityOrigin"] = origin.into();
            assert!(
                offered(Some(&data.to_string()), None).is_err(),
                "accepted {origin}"
            );
        }
        // Every catalog entry is checked, including the ones a build is not offered.
        let mut data: serde_json::Value = serde_json::from_str(CATALOG).unwrap();
        data[2]["endpoint"] = "http://updates.example.org/dev.json".into();
        assert!(offered(Some(&data.to_string()), None).is_err());
    }

    #[test]
    fn rejects_unusable_or_ambiguous_distributor_configuration() {
        let endpoint = Some("https://updates.example.org/stable.json");
        assert!(parse(Some(CHANNELS), endpoint, false).is_err());
        assert!(parse(
            Some(CHANNELS),
            Some("https://updates.example.org/other.json"),
            true
        )
        .is_err());
        for raw in ["[]", "{}", "invalid"] {
            assert!(parse(Some(raw), endpoint, true).is_err(), "accepted {raw}");
        }
        for (field, value) in [
            ("id", "stable"),
            ("id", "Beta"),
            ("id", ""),
            ("label", "Stable"),
            ("label", " "),
            ("endpoint", "https://updates.example.org/stable.json"),
            ("endpoint", "http://updates.example.org/beta.json"),
            (
                "endpoint",
                "https://user:password@updates.example.org/beta.json",
            ),
            ("endpoint", "https://updates.example.org/beta.json#fragment"),
        ] {
            let mut data: serde_json::Value = serde_json::from_str(CHANNELS).unwrap();
            data[1][field] = value.into();
            assert!(
                parse(Some(&data.to_string()), endpoint, true).is_err(),
                "accepted {field}={value}"
            );
        }
    }
}
