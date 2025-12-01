/**
 * Gmail Parser - Multiple extraction strategies for robustness
 */

export interface GmailContent {
    emailBody: string;
    subject: string;
    from: string;
    date: string;
    isThread: boolean;
}

/**
 * Extract email content using multiple fallback strategies
 */
export async function extractGmailContent(tabId: number): Promise<GmailContent> {
    console.log('[GmailToXero] [GmailParser] extractGmailContent called for tab', tabId);

    const result = await chrome.scripting.executeScript({
        target: { tabId },
        func: extractContentFromDOM
    });

    console.log('[GmailToXero] [GmailParser] executeScript result', result);

    if (!result[0]?.result) {
        console.error('[GmailToXero] [GmailParser] No result returned from content script', result);
        throw new Error('Failed to extract email content');
    }

    return result[0].result;
}

/**
 * DOM extraction function (runs in Gmail page context)
 */
function extractContentFromDOM(): GmailContent {
    console.log('[GmailToXero] [GmailParser:DOM] extractContentFromDOM called');
    // Strategy 1: Try modern Gmail selectors
    let emailBody = document.querySelector('[data-message-id] .a3s')?.textContent || '';
    let subject = document.querySelector('h2.hP')?.textContent || '';
    let from = document.querySelector('[email]')?.getAttribute('email') || '';

    // Strategy 2: Fallback to alternative selectors
    if (!emailBody) {
        emailBody = document.querySelector('.ii.gt')?.textContent || '';
    }

    if (!subject) {
        subject = document.querySelector('.hP')?.textContent ||
            document.querySelector('[data-legacy-thread-id]')?.getAttribute('aria-label') || '';
    }

    if (!from) {
        const fromElement = document.querySelector('.gD');
        from = fromElement?.getAttribute('email') ||
            fromElement?.textContent || '';
    }

    // Strategy 3: Extract from email header
    const dateElement = document.querySelector('.g3');
    const date = dateElement?.getAttribute('title') ||
        dateElement?.textContent ||
        new Date().toISOString();

    // Detect if this is a thread
    const messageCount = document.querySelectorAll('[data-message-id]').length;
    const isThread = messageCount > 1;

    // If thread, try to get the most recent message
    if (isThread) {
        const messages = document.querySelectorAll('[data-message-id]');
        const lastMessage = messages[messages.length - 1];
        if (lastMessage) {
            emailBody = lastMessage.querySelector('.a3s')?.textContent || emailBody;
        }
    }

	    // Clean up the content
	    // NOTE: This helper must be defined inside this function so it is available
	    // in the Gmail page context when chrome.scripting.executeScript serializes
	    // and runs this function. Top-level helpers are not accessible there.
	    const cleanEmailBody = (body: string): string => {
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
	        cleaned = cleaned.trim();

	        return cleaned;
	    };

	    emailBody = cleanEmailBody(emailBody);
    subject = subject.trim();
    from = from.trim();

    console.log('[GmailToXero] [GmailParser:DOM] Extraction raw result stats', {
        emailBodyLength: emailBody?.length ?? 0,
        subjectPreview: subject?.slice(0, 80),
        fromPreview: from?.slice(0, 80),
        date,
        isThread,
        messageCount
    });

    return {
        emailBody,
        subject,
        from,
        date,
        isThread
    };
}

/**
 * Validate extracted content
 */
export function validateGmailContent(content: GmailContent): { valid: boolean; errors: string[] } {
    const errors: string[] = [];

    if (!content.emailBody || content.emailBody.length < 10) {
        errors.push('Email body is too short or empty');
    }

    if (!content.subject) {
        errors.push('Email subject is missing');
    }

    if (!content.from) {
        errors.push('Sender email is missing');
    }

    const result = {
        valid: errors.length === 0,
        errors
    };

    if (result.valid) {
        console.log('[GmailToXero] [GmailParser] Gmail content validation passed');
    } else {
        console.warn('[GmailToXero] [GmailParser] Gmail content validation failed', {
            errors,
            summary: {
                emailBodyLength: content.emailBody?.length ?? 0,
                subjectPreview: content.subject?.slice(0, 80),
                fromPreview: content.from?.slice(0, 80)
            }
        });
    }

    return result;
}
