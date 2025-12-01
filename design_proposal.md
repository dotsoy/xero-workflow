# Gmail to Xero Chrome Extension - Design Proposal

## 1. Product Overview
A Chrome Extension that resides in the Gmail interface, detects invoice/receipt emails, extracts key billing data, and formats it for Xero import (CSV) or direct API injection.

## 2. Key Billing Information (Xero Mapping)
The following fields are essential for a valid Xero Bill/Invoice:

| Field Name | Xero Field | Description | Priority |
| :--- | :--- | :--- | :--- |
| **Vendor/Contact** | `ContactName` | The sender of the invoice (e.g., AWS, Uber). | High |
| **Invoice Date** | `Date` | Date of issue. | High |
| **Due Date** | `DueDate` | Payment deadline. | Medium |
| **Invoice Number** | `InvoiceNumber` | Unique identifier from vendor. | High |
| **Reference** | `Reference` | Additional ref (e.g., PO Number). | Low |
| **Total Amount** | `Total` | Grand total including tax. | High |
| **Currency** | `CurrencyCode` | e.g., USD, AUD, CNY. | High |
| **Tax Amount** | `TaxAmount` | Total tax component. | Medium |
| **Description** | `Description` | Line item description. | Medium |
| **Account Code** | `AccountCode` | General Ledger code in Xero (e.g., 400 - Advertising). | High (User Input) |
| **Tax Type** | `TaxType` | e.g., "Tax on Purchases". | Medium |

## 3. Technical Architecture & Key Challenges

### 3.1. Gmail Integration Strategy
**Approach A: DOM Parsing (Content Script)**
- **Pros**: No OAuth scopes required for "Reading emails" (if just scraping current page). Easier to start.
- **Cons**: Gmail's DOM is obfuscated and changes frequently. Very brittle.
- **Recommendation**: Use a hybrid approach. Use **Gmail API** for reliable message content retrieval, but use a Content Script for the UI overlay (Button/Sidebar).
- **Technical Point**: We will need `chrome.identity` to get an OAuth token to query the Gmail API for the *current* message ID found in the URL.

### 3.2. Data Extraction Engine (The "Brain")
Emails come in infinite formats (PDF attachments, HTML tables, plain text).
- **Solution**: Use an LLM (e.g., Gemini Flash or OpenAI GPT-4o-mini) to parse the raw email text/HTML into JSON.
- **Workflow**:
    1. Extension extracts email body + PDF attachment text (via PDF.js).
    2. Sends text to LLM with a schema prompt.
    3. LLM returns structured JSON matching Xero fields.

### 3.3. Xero Integration
**Strategy: CSV Export**
- The extension will generate a CSV file formatted specifically for Xero's "Import Bills" feature.
- **Workflow**: User clicks "Export", a `.csv` file is downloaded, and the user imports it into Xero via the web interface.
- **Benefits**:
    - No complex OAuth app approval required from Xero.
    - User retains full control to review data in Excel/Numbers before importing.
    - Simpler and faster initial release.

### 3.4. Security & Privacy
- **Data Handling**: Processing financial data requires strict privacy.
- **Policy**: No data storage on intermediate servers. Processing should happen client-side or via a stateless API call to the LLM.

### 3.5. Export History & Dashboard
- **Requirement**: Users need to see a log of what has been extracted/exported.
- **Storage**: Use `chrome.storage.local` to persist extracted bills.
- **UI**: A dedicated "Dashboard" page (or "History" tab in the side panel) to:
    - List all previously extracted bills (Date, Vendor, Amount, Status).
    - Click an item to view full details (JSON view or Form view).
    - Re-download CSV for past items.
