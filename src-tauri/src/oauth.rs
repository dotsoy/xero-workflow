use base64::{engine::general_purpose::URL_SAFE_NO_PAD, Engine};
use rand::RngCore;
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::io::{BufRead, BufReader, Write};
use std::net::TcpListener;
use std::sync::Mutex;
use tauri::State;
use url::Url;

const GOOGLE_AUTH_URL: &str = "https://accounts.google.com/o/oauth2/v2/auth";
const GOOGLE_TOKEN_URL: &str = "https://oauth2.googleapis.com/token";
const REDIRECT_PORT: u16 = 8085;
const REDIRECT_URI: &str = "http://127.0.0.1:8085/callback";
const SCOPES: &str = "https://www.googleapis.com/auth/gmail.readonly";

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct OAuthTokens {
    pub access_token: String,
    pub refresh_token: Option<String>,
    pub expires_at: Option<u64>,
}

#[derive(Default)]
pub struct OAuthState {
    pub tokens: Mutex<Option<OAuthTokens>>,
    pub code_verifier: Mutex<Option<String>>,
}

fn generate_code_verifier() -> String {
    let mut buf = [0u8; 32];
    rand::rng().fill_bytes(&mut buf);
    URL_SAFE_NO_PAD.encode(buf)
}

fn generate_code_challenge(verifier: &str) -> String {
    let mut hasher = Sha256::new();
    hasher.update(verifier.as_bytes());
    let result = hasher.finalize();
    URL_SAFE_NO_PAD.encode(result)
}

#[tauri::command]
pub fn get_auth_url(client_id: String, state: State<OAuthState>) -> Result<String, String> {
    let code_verifier = generate_code_verifier();
    let code_challenge = generate_code_challenge(&code_verifier);

    // Store the code verifier for later use
    *state.code_verifier.lock().unwrap() = Some(code_verifier);

    let auth_url = Url::parse_with_params(
        GOOGLE_AUTH_URL,
        &[
            ("client_id", client_id.as_str()),
            ("redirect_uri", REDIRECT_URI),
            ("response_type", "code"),
            ("scope", SCOPES),
            ("code_challenge", &code_challenge),
            ("code_challenge_method", "S256"),
            ("access_type", "offline"),
            ("prompt", "consent"),
        ],
    )
    .map_err(|e| e.to_string())?;

    Ok(auth_url.to_string())
}

#[tauri::command]
pub async fn wait_for_oauth_callback(state: State<'_, OAuthState>) -> Result<String, String> {
    let listener =
        TcpListener::bind(format!("127.0.0.1:{}", REDIRECT_PORT)).map_err(|e| e.to_string())?;

    log::info!("Waiting for OAuth callback on port {}", REDIRECT_PORT);

    let (mut stream, _) = listener.accept().map_err(|e| e.to_string())?;

    let mut reader = BufReader::new(&stream);
    let mut request_line = String::new();
    reader.read_line(&mut request_line).map_err(|e| e.to_string())?;

    // Parse the authorization code from the request
    let code = request_line
        .split_whitespace()
        .nth(1)
        .and_then(|path| Url::parse(&format!("http://localhost{}", path)).ok())
        .and_then(|url| {
            url.query_pairs()
                .find(|(key, _)| key == "code")
                .map(|(_, value)| value.to_string())
        })
        .ok_or("Failed to extract authorization code")?;

    // Send a success response to the browser
    let response = "HTTP/1.1 200 OK\r\n\
        Content-Type: text/html\r\n\
        Connection: close\r\n\r\n\
        <html><body><h1>Authorization successful!</h1>\
        <p>You can close this window and return to the app.</p>\
        <script>window.close();</script></body></html>";

    stream.write_all(response.as_bytes()).map_err(|e| e.to_string())?;

    // Get the stored code verifier
    let code_verifier = state
        .code_verifier
        .lock()
        .unwrap()
        .take()
        .ok_or("No code verifier found")?;

    // Return code and verifier as JSON
    Ok(serde_json::json!({
        "code": code,
        "code_verifier": code_verifier
    })
    .to_string())
}

#[tauri::command]
pub fn get_stored_tokens(state: State<OAuthState>) -> Option<OAuthTokens> {
    state.tokens.lock().unwrap().clone()
}

#[tauri::command]
pub fn store_tokens(tokens: OAuthTokens, state: State<OAuthState>) {
    *state.tokens.lock().unwrap() = Some(tokens);
}

#[tauri::command]
pub fn clear_tokens(state: State<OAuthState>) {
    *state.tokens.lock().unwrap() = None;
}

pub fn get_token_url() -> &'static str {
    GOOGLE_TOKEN_URL
}

pub fn get_redirect_uri() -> &'static str {
    REDIRECT_URI
}

