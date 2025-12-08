
export interface GmailMessageSummary {
    id: string;
    threadId: string;
    snippet: string;
    internalDate: string;
    subject: string;
    from: string;
}

export interface GmailMessageFull {
    id: string;
    threadId: string;
    labelIds: string[];
    snippet: string;
    payload: GmailPayload;
    internalDate: string;
}

export interface GmailPayload {
    partId: string;
    mimeType: string;
    filename: string;
    headers: GmailHeader[];
    body: GmailBody;
    parts?: GmailPayload[];
}

export interface GmailHeader {
    name: string;
    value: string;
}

export interface GmailBody {
    size: number;
    data?: string;
    attachmentId?: string;
}

export class GmailService {
    private token: string | null = null;

    async getAuthToken(interactive: boolean = true): Promise<string> {
        return new Promise((resolve, reject) => {
            chrome.identity.getAuthToken({ interactive }, (result: any) => {
                if (chrome.runtime.lastError) {
                    console.error('[GmailService] Auth error:', chrome.runtime.lastError);
                    reject(chrome.runtime.lastError);
                    return;
                }
                // Handle both string (older types) and object (newer types) return values
                const token = typeof result === 'string' ? result : result?.token;

                if (token) {
                    this.token = token;
                    resolve(token);
                } else {
                    reject(new Error('No token received'));
                }
            });
        });
    }

    async ensureAuth(): Promise<string> {
        if (this.token) return this.token;
        return this.getAuthToken(false).catch(() => this.getAuthToken(true));
    }

    private async fetchWithAuth(url: string, options: RequestInit = {}): Promise<Response> {
        const token = await this.ensureAuth();
        const headers = {
            ...options.headers,
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json',
        };

        const response = await fetch(url, { ...options, headers });

        if (response.status === 401) {
            // Token might be expired, retry once
            console.log('[GmailService] 401 Unauthorized, retrying with new token...');
            await new Promise<void>((resolve) => {
                chrome.identity.removeCachedAuthToken({ token }, () => resolve());
            });
            this.token = null;
            const newToken = await this.ensureAuth();
            const newHeaders = {
                ...options.headers,
                'Authorization': `Bearer ${newToken}`,
                'Content-Type': 'application/json',
            };
            return fetch(url, { ...options, headers: newHeaders });
        }

        if (!response.ok) {
            throw new Error(`Gmail API error: ${response.status} ${response.statusText}`);
        }

        return response;
    }

	    async listMessages(maxResults: number = 10, labelIds?: string[]): Promise<GmailMessageSummary[]> {
	        const params = new URLSearchParams({ maxResults: String(maxResults) });
	        if (labelIds && labelIds.length > 0) {
	            for (const id of labelIds) {
	                params.append('labelIds', id);
	            }
	        }
	        const url = `https://gmail.googleapis.com/gmail/v1/users/me/messages?${params.toString()}`;
	        const response = await this.fetchWithAuth(url);
        const data = await response.json();

        if (!data.messages) return [];

        // Fetch details for each message to get snippet/headers (batching would be better but keeping it simple)
        // Actually, list only gives IDs. We need to fetch details.
        // To make it faster, we can use batch request or just parallel fetch.
        // For 10 items, parallel fetch is fine.

        const summaries = await Promise.all(
            data.messages.map((msg: { id: string }) => this.getMessageDetails(msg.id))
        );

        return summaries;
    }

    async getMessageDetails(messageId: string): Promise<GmailMessageSummary> {
        const url = `https://gmail.googleapis.com/gmail/v1/users/me/messages/${messageId}?format=metadata&metadataHeaders=Subject&metadataHeaders=From&metadataHeaders=Date`;
        const response = await this.fetchWithAuth(url);
        const data = await response.json();

        const headers = data.payload.headers as GmailHeader[];
        const subject = headers.find(h => h.name === 'Subject')?.value || '(No Subject)';
        const from = headers.find(h => h.name === 'From')?.value || '(Unknown Sender)';

        return {
            id: data.id,
            threadId: data.threadId,
            snippet: data.snippet,
            internalDate: data.internalDate,
            subject,
            from
        };
    }

    async getMessageFull(messageId: string): Promise<GmailMessageFull> {
        const url = `https://gmail.googleapis.com/gmail/v1/users/me/messages/${messageId}?format=full`;
        const response = await this.fetchWithAuth(url);
        return response.json();
    }

    async getAttachment(messageId: string, attachmentId: string): Promise<Blob> {
        const url = `https://gmail.googleapis.com/gmail/v1/users/me/messages/${messageId}/attachments/${attachmentId}`;
        const response = await this.fetchWithAuth(url);
        const data = await response.json();

        // data.data is base64url encoded
        const base64 = data.data.replace(/-/g, '+').replace(/_/g, '/');
        const binaryString = atob(base64);
        const bytes = new Uint8Array(binaryString.length);
        for (let i = 0; i < binaryString.length; i++) {
            bytes[i] = binaryString.charCodeAt(i);
        }

        return new Blob([bytes]);
    }
}

export const gmailService = new GmailService();
