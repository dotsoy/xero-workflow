const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || '';
const GOOGLE_CLIENT_SECRET = import.meta.env.VITE_GOOGLE_CLIENT_SECRET || '';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const REDIRECT_URI = 'https://localhost:5173';
const SCOPE = 'https://www.googleapis.com/auth/gmail.readonly';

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
    scope: string;
}



class AuthService {
    private tokens: OAuthTokens | null = null;
    private readonly STORAGE_KEY = 'oauth_tokens';

    constructor() {
        this.loadTokens();
    }

    private loadTokens() {
        const stored = localStorage.getItem(this.STORAGE_KEY);
        if (stored) {
            try {
                this.tokens = JSON.parse(stored);
            } catch (e) {
                console.error('[AuthService] Failed to parse stored tokens', e);
                this.tokens = null;
            }
        }
    }

    private saveTokens(tokens: OAuthTokens) {
        this.tokens = tokens;
        localStorage.setItem(this.STORAGE_KEY, JSON.stringify(tokens));
    }

    async clearTokens(): Promise<void> {
        this.tokens = null;
        localStorage.removeItem(this.STORAGE_KEY);
    }

    async initiateOAuthFlow(): Promise<void> {
        if (!GOOGLE_CLIENT_ID) {
            throw new Error('VITE_GOOGLE_CLIENT_ID is not configured.');
        }

        const params = new URLSearchParams({
            client_id: GOOGLE_CLIENT_ID,
            redirect_uri: REDIRECT_URI,
            response_type: 'code',
            scope: SCOPE,
            access_type: 'offline', // Request refresh token
            prompt: 'consent' // Force consent to ensure we get a refresh token
        });

        window.location.href = `${AUTH_URL}?${params.toString()}`;
    }

    async handleCallback(code: string): Promise<OAuthTokens> {
        if (!GOOGLE_CLIENT_SECRET) {
            throw new Error('VITE_GOOGLE_CLIENT_SECRET is missing. Cannot exchange code.');
        }

        const body = new URLSearchParams({
            client_id: GOOGLE_CLIENT_ID,
            client_secret: GOOGLE_CLIENT_SECRET,
            code,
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
            console.error('[AuthService] Token exchange failed:', error);
            throw new Error(`Token exchange failed: ${error}`);
        }

        const data: TokenResponse = await response.json();

        const tokens: OAuthTokens = {
            access_token: data.access_token,
            refresh_token: data.refresh_token,
            expires_at: Date.now() + data.expires_in * 1000,
        };

        this.saveTokens(tokens);
        return tokens;
    }

    async refreshAccessToken(): Promise<OAuthTokens> {
        if (!this.tokens?.refresh_token) {
            throw new Error('No refresh token available');
        }

        // Standard Web App Refresh needs Secret
        const body = new URLSearchParams({
            client_id: GOOGLE_CLIENT_ID,
            client_secret: GOOGLE_CLIENT_SECRET,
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

        this.saveTokens(tokens);
        return tokens;
    }

    async getAccessToken(): Promise<string> {
        if (!this.tokens) {
            this.loadTokens();
        }

        if (this.tokens?.access_token) {
            if (!this.tokens.expires_at || this.tokens.expires_at > Date.now() + 60000) {
                return this.tokens.access_token;
            }
            // Token expired or expiring soon, try refresh
            if (this.tokens.refresh_token) {
                try {
                    const newTokens = await this.refreshAccessToken();
                    return newTokens.access_token;
                } catch (e) {
                    console.warn('[AuthService] Refresh failed', e);
                    // If refresh fails, we might need to re-login, but here we just throw or return null?
                    // Throwing triggers the UI to show "Connect" button
                    throw new Error('Token expired and refresh failed');
                }
            }
        }

        throw new Error('No valid token. Please sign in.');
    }

    isAuthenticated(): boolean {
        return !!this.tokens?.access_token;
    }
}

export const authService = new AuthService();

