import type { GmailMessageFull, GmailPayload } from '@/services/gmail';

export interface GmailContent {
    emailBody: string;
    subject: string;
    from: string;
    date: string;
    isThread: boolean;
}

export interface ParsedAttachment {
    id: string;
    filename: string;
    mimeType: string;
    size: number;
}

export interface GmailAPIContent extends GmailContent {
    attachments: ParsedAttachment[];
}

export function parseGmailMessage(message: GmailMessageFull): GmailAPIContent {
    const headers = message.payload.headers;
    const subject = headers.find(h => h.name === 'Subject')?.value || '';
    const from = headers.find(h => h.name === 'From')?.value || '';
    const date = headers.find(h => h.name === 'Date')?.value || '';

    // Extract body
    let emailBody = '';
    const attachments: ParsedAttachment[] = [];

    function traverseParts(payload: GmailPayload) {
        if (payload.mimeType === 'text/plain' && payload.body.data) {
            emailBody += decodeBase64Url(payload.body.data);
        } else if (payload.mimeType === 'text/html' && payload.body.data) {
            // Prefer HTML if we haven't found plain text, or append? 
            // Usually we want plain text for LLM, but HTML might be needed if plain is missing.
            // For now, let's prioritize plain text. If we already have plain text, ignore HTML?
            // Or maybe we should just grab all text.
            // Let's grab text/plain if available.
        }

        if (payload.filename && payload.body.attachmentId) {
            attachments.push({
                id: payload.body.attachmentId,
                filename: payload.filename,
                mimeType: payload.mimeType,
                size: payload.body.size
            });
        }

        if (payload.parts) {
            payload.parts.forEach(traverseParts);
        }
    }

    traverseParts(message.payload);

    // If no plain text found, try to find HTML and convert to text?
    // For simplicity, if emailBody is empty, let's try to find html parts again.
    if (!emailBody) {
        function traverseForHtml(payload: GmailPayload) {
            if (payload.mimeType === 'text/html' && payload.body.data) {
                const html = decodeBase64Url(payload.body.data);
                emailBody += stripHtml(html);
            }
            if (payload.parts) {
                payload.parts.forEach(traverseForHtml);
            }
        }
        traverseForHtml(message.payload);
    }

    return {
        emailBody: cleanEmailBody(emailBody),
        subject,
        from,
        date,
        isThread: message.threadId !== message.id, // Rough heuristic
        attachments
    };
}

function decodeBase64Url(input: string): string {
    // Replace non-url compatible chars
    const base64 = input.replace(/-/g, '+').replace(/_/g, '/');
    // Decode
    return atob(base64);
}

function stripHtml(html: string): string {
    const tmp = document.createElement('DIV');
    tmp.innerHTML = html;
    return tmp.textContent || tmp.innerText || '';
}

function cleanEmailBody(body: string): string {
    // Remove common email signatures
    const signaturePatterns = [
        /--\s*\n.*$/s,  // -- signature
        /Best regards,.*$/si,
        /Sincerely,.*$/si,
        /Thanks,.*$/si,
        /Sent from my .*$/si,
        /This email and any attachments.*$/si
    ];

    let cleaned = body;
    for (const pattern of signaturePatterns) {
        cleaned = cleaned.replace(pattern, '');
    }

    // Remove excessive whitespace
    cleaned = cleaned.replace(/\n{3,}/g, '\n\n');
    return cleaned.trim();
}
