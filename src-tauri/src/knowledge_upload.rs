//! Native half of own-knowledge file upload. The admin panel's calls reach only
//! the Builderlab API, so the bytes of a file cannot go to the bucket from the
//! page: `connect-src` names no bucket origin and `host.request` carries no
//! binary body. The runtime answers `knowledge/files/upload-url` with a
//! presigned `PUT`; the page hands that request and the bytes here, and this
//! command sends them.
//!
//! The presigned URL authenticates itself, so no sign-in is involved. Because
//! the request comes from the page, it is held to exactly what the presigner
//! makes: method `PUT`, `https`, no credentials or port, and the host of a
//! knowledge bucket, `<env>-s3-colmenis-knowledge.s3.us-east-2.amazonaws.com`
//! (the virtual-hosted form the AWS SDK presigns for the region). Headers are
//! sent as given, redirects are never followed, and a body is at most 50 MiB.
//! `browser-host/knowledge-upload.mjs` applies the same rule for the web host.
use reqwest::header::{HeaderMap, HeaderName, HeaderValue};
use serde::{Deserialize, Serialize};
use std::{collections::BTreeMap, time::Duration};

const MAX_BYTES: usize = 50 * 1024 * 1024;
const MAX_METADATA: usize = 16 * 1024;
const MAX_HEADERS: usize = 32;
const TIMEOUT: Duration = Duration::from_secs(600);
const ENVIRONMENTS: [&str; 4] = ["dev", "qas", "sbx", "prd"];
const HOST_TAIL: &str = "-s3-colmenis-knowledge.s3.us-east-2.amazonaws.com";
/// Headers the caller never chooses: the transport sets the first two, and a
/// presigned request carries its authority in the URL.
const SET_BY_TRANSPORT: [&str; 2] = ["host", "content-length"];
const REFUSED: [&str; 4] = [
    "authorization",
    "cookie",
    "proxy-authorization",
    "transfer-encoding",
];

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Metadata {
    url: String,
    method: String,
    headers: BTreeMap<String, String>,
}

#[derive(Debug, PartialEq, Serialize)]
pub(crate) struct Uploaded {
    status: u16,
    etag: Option<String>,
}

/// Whether `host` is a knowledge bucket's regional S3 host.
fn allowed_host(host: &str) -> bool {
    ENVIRONMENTS
        .iter()
        .any(|env| host.strip_prefix(env) == Some(HOST_TAIL))
}

/// The URL and headers to send, or why the request is refused.
fn validate(metadata: &Metadata, length: usize) -> Result<(reqwest::Url, HeaderMap), String> {
    if metadata.method != "PUT" {
        return Err("Only PUT is allowed".into());
    }
    if length == 0 || length > MAX_BYTES {
        return Err("The file is empty or larger than 50 MiB".into());
    }
    let url = reqwest::Url::parse(&metadata.url).map_err(|_| "Invalid upload URL")?;
    if url.scheme() != "https"
        || !url.username().is_empty()
        || url.password().is_some()
        || url.port().is_some()
        || url.fragment().is_some()
        || !url.host_str().is_some_and(allowed_host)
    {
        return Err("The upload target is not a knowledge bucket".into());
    }
    if metadata.headers.len() > MAX_HEADERS {
        return Err("Too many upload headers".into());
    }
    let mut headers = HeaderMap::new();
    for (name, value) in &metadata.headers {
        let lower = name.to_ascii_lowercase();
        if REFUSED.contains(&lower.as_str()) {
            return Err("An upload header is not allowed".into());
        }
        if lower == "content-length" && value.trim().parse::<usize>() != Ok(length) {
            return Err("The upload length does not match the signed length".into());
        }
        if SET_BY_TRANSPORT.contains(&lower.as_str()) {
            continue;
        }
        headers.insert(
            HeaderName::from_bytes(lower.as_bytes()).map_err(|_| "Invalid upload header")?,
            HeaderValue::from_str(value).map_err(|_| "Invalid upload header")?,
        );
    }
    Ok((url, headers))
}

/// `PUT`s the raw request body to the presigned request in the
/// `x-colmenis-knowledge-upload` header (`{url, method, headers}`).
#[tauri::command]
pub(crate) async fn knowledge_upload(request: tauri::ipc::Request<'_>) -> Result<Uploaded, String> {
    let tauri::ipc::InvokeBody::Raw(bytes) = request.body() else {
        return Err("The upload body must be raw bytes".into());
    };
    let metadata: Metadata = request
        .headers()
        .get("x-colmenis-knowledge-upload")
        .and_then(|value| value.to_str().ok())
        .filter(|value| value.len() <= MAX_METADATA)
        .and_then(|value| serde_json::from_str(value).ok())
        .ok_or("Invalid upload request")?;
    let (url, headers) = validate(&metadata, bytes.len())?;
    let client = reqwest::Client::builder()
        .user_agent(crate::relay::user_agent())
        .redirect(reqwest::redirect::Policy::none())
        .retry(reqwest::retry::never())
        .timeout(TIMEOUT)
        .build()
        .map_err(|_| "The upload client is unavailable")?;
    let response = client
        .put(url)
        .headers(headers)
        .body(bytes.clone())
        .send()
        .await
        .map_err(|_| "The upload could not be sent")?;
    Ok(Uploaded {
        status: response.status().as_u16(),
        etag: response
            .headers()
            .get(reqwest::header::ETAG)
            .and_then(|value| value.to_str().ok())
            .map(str::to_owned),
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    const URL: &str = "https://dev-s3-colmenis-knowledge.s3.us-east-2.amazonaws.com/org/base/file?X-Amz-Signature=abc";

    fn metadata(url: &str, method: &str, headers: &[(&str, &str)]) -> Metadata {
        Metadata {
            url: url.into(),
            method: method.into(),
            headers: headers
                .iter()
                .map(|(k, v)| ((*k).into(), (*v).into()))
                .collect(),
        }
    }

    fn refused(url: &str, method: &str, headers: &[(&str, &str)], length: usize) -> bool {
        validate(&metadata(url, method, headers), length).is_err()
    }

    #[test]
    fn a_presigned_put_to_a_knowledge_bucket_is_sent_with_its_headers() {
        let (url, headers) = validate(
            &metadata(
                URL,
                "PUT",
                &[
                    ("content-type", "application/pdf"),
                    ("content-length", "5"),
                    ("x-amz-checksum-sha256", "abc="),
                    (
                        "host",
                        "dev-s3-colmenis-knowledge.s3.us-east-2.amazonaws.com",
                    ),
                ],
            ),
            5,
        )
        .unwrap();
        assert_eq!(url.as_str(), URL);
        assert_eq!(headers.len(), 2);
        assert_eq!(headers["x-amz-checksum-sha256"], "abc=");
    }

    #[test]
    fn every_environment_bucket_is_allowed() {
        for env in ["dev", "qas", "sbx", "prd"] {
            let url =
                format!("https://{env}-s3-colmenis-knowledge.s3.us-east-2.amazonaws.com/k?X=1");
            assert!(!refused(&url, "PUT", &[], 1), "{env}");
        }
    }

    #[test]
    fn only_put_is_allowed() {
        for method in ["POST", "GET", "DELETE", "put", ""] {
            assert!(refused(URL, method, &[], 1), "{method}");
        }
    }

    #[test]
    fn only_https_to_a_knowledge_bucket_host_is_allowed() {
        for url in [
            "http://dev-s3-colmenis-knowledge.s3.us-east-2.amazonaws.com/k",
            "https://dev-s3-colmenis-media.s3.us-east-2.amazonaws.com/k",
            "https://dev-s3-colmenis-knowledge.s3.us-east-1.amazonaws.com/k",
            "https://s3.us-east-2.amazonaws.com/dev-s3-colmenis-knowledge/k",
            "https://evil.com/dev-s3-colmenis-knowledge.s3.us-east-2.amazonaws.com",
            "https://dev-s3-colmenis-knowledge.s3.us-east-2.amazonaws.com.evil.com/k",
            "https://x.dev-s3-colmenis-knowledge.s3.us-east-2.amazonaws.com/k",
            "https://stg-s3-colmenis-knowledge.s3.us-east-2.amazonaws.com/k",
            "https://dev-s3-colmenis-knowledge.s3.us-east-2.amazonaws.com:8443/k",
            "https://user@dev-s3-colmenis-knowledge.s3.us-east-2.amazonaws.com/k",
            "https://evil.com@dev-s3-colmenis-knowledge.s3.us-east-2.amazonaws.com.evil.com/k",
            "https://dev-s3-colmenis-knowledge.s3.us-east-2.amazonaws.com/k#frag",
            "https://127.0.0.1/k",
            "not a url",
        ] {
            assert!(refused(url, "PUT", &[], 1), "{url}");
        }
    }

    #[test]
    fn the_size_is_capped_at_50_mib_and_never_empty() {
        assert!(!refused(URL, "PUT", &[], MAX_BYTES));
        assert!(refused(URL, "PUT", &[], MAX_BYTES + 1));
        assert!(refused(URL, "PUT", &[], 0));
    }

    #[test]
    fn a_signed_length_must_match_the_body() {
        assert!(refused(URL, "PUT", &[("Content-Length", "6")], 5));
        assert!(refused(URL, "PUT", &[("content-length", "x")], 5));
    }

    #[test]
    fn credentials_and_malformed_headers_are_refused() {
        for (name, value) in [
            ("Authorization", "Bearer x"),
            ("Cookie", "a=b"),
            ("bad name", "x"),
            ("x-ok", "line\nbreak"),
        ] {
            assert!(refused(URL, "PUT", &[(name, value)], 1), "{name}");
        }
    }
}
