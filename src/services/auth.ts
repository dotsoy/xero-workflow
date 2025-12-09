import { invoke } from '@tauri-apps/api/core';
import { open } from '@tauri-apps/plugin-shell';
import { fetch } from '@tauri-apps/plugin-http';

// You need to set this in GCP Console for your OAuth 2.0 Client ID
// For desktop apps, use "Desktop app" type
const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || '';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const REDIRECT_URI = 'http://127.0.0.1:8085/callback';

export interface OAuthTokens {
    access_token: string;
    refresh_token?: string;
    expires_at?: number;
}

interface TokenResponse {
    access_token: string;
    refresh_token?: string;
    expires_in: number;
    token_type: string;
}

class AuthService {
    private tokens: OAuthTokens | null = null;

    async getStoredTokens(): Promise<OAuthTokens | null> {
        try {
            const tokens = await invoke<OAuthTokens | null>('get_stored_tokens');
            if (tokens) {
                this.tokens = tokens;
            }
            return tokens;
        } catch (error) {
            console.error('[AuthService] Failed to get stored tokens:', error);
            return null;
        }
    }

    async storeTokens(tokens: OAuthTokens): Promise<void> {
        this.tokens = tokens;
        await invoke('store_tokens', { tokens });
    }

    async clearTokens(): Promise<void> {
        this.tokens = null;
        await invoke('clear_tokens');
    }

    async startOAuthFlow(): Promise<OAuthTokens> {
        if (!GOOGLE_CLIENT_ID) {
            throw new Error('VITE_GOOGLE_CLIENT_ID is not configured. Please set it in .env file.');
        }

        // Get the authorization URL with PKCE challenge
        const authUrl = await invoke<string>('get_auth_url', { clientId: GOOGLE_CLIENT_ID });

        // Open the browser for the user to authenticate
        await open(authUrl);

        // Wait for the OAuth callback on the local server
        const callbackResult = await invoke<string>('wait_for_oauth_callback');
        const { code, code_verifier } = JSON.parse(callbackResult);

        // Exchange the authorization code for tokens
        const tokens = await this.exchangeCodeForTokens(code, code_verifier);
        await this.storeTokens(tokens);

        return tokens;
    }

    private async exchangeCodeForTokens(code: string, codeVerifier: string): Promise<OAuthTokens> {
        const body = new URLSearchParams({
            client_id: GOOGLE_CLIENT_ID,
            code,
            code_verifier: codeVerifier,
            grant_type: 'authorization_code',
            redirect_uri: REDIRECT_URI,
        });

        const response = await fetch(TOKEN_URL, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded',
            },
            body: body.toString(),
        });

        if (!response.ok) {
            const error = await response.text();
            throw new Error(`Token exchange failed: ${error}`);
        }

        const data: TokenResponse = await response.json();

        return {
            access_token: data.access_token,
            refresh_token: data.refresh_token,
            expires_at: Date.now() + data.expires_in * 1000,
        };
    }

    async refreshAccessToken(): Promise<OAuthTokens> {
        if (!this.tokens?.refresh_token) {
            throw new Error('No refresh token available');
        }

        const body = new URLSearchParams({
            client_id: GOOGLE_CLIENT_ID,
            refresh_token: this.tokens.refresh_token,
            grant_type: 'refresh_token',
        });

        const response = await fetch(TOKEN_URL, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded',
            },
            body: body.toString(),
        });

        if (!response.ok) {
            const error = await response.text();
            throw new Error(`Token refresh failed: ${error}`);
        }

        const data: TokenResponse = await response.json();

        const tokens: OAuthTokens = {
            access_token: data.access_token,
            refresh_token: data.refresh_token || this.tokens.refresh_token,
            expires_at: Date.now() + data.expires_in * 1000,
        };

        await this.storeTokens(tokens);
        return tokens;
    }

    async getAccessToken(): Promise<string> {
        // Try to get stored tokens first
        if (!this.tokens) {
            await this.getStoredTokens();
        }

        // If we have tokens and they're not expired, return the access token
        if (this.tokens?.access_token) {
            if (!this.tokens.expires_at || this.tokens.expires_at > Date.now() + 60000) {
                return this.tokens.access_token;
            }
            // Token is about to expire, try to refresh
            if (this.tokens.refresh_token) {
                try {
                    const newTokens = await this.refreshAccessToken();
                    return newTokens.access_token;
                } catch {
                    // Refresh failed, need to re-authenticate
                }
            }
        }

        // No valid tokens, start OAuth flow
        const tokens = await this.startOAuthFlow();
        return tokens.access_token;
    }

    isAuthenticated(): boolean {
        return !!this.tokens?.access_token;
    }
}

export const authService = new AuthService();

