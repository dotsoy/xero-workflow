import type { XeroBill } from './types';

const STORAGE_KEY = 'xero_bills';

export const storage = {
    async saveBill(bill: XeroBill): Promise<void> {
        const bills = await this.getBills();
        const existingIndex = bills.findIndex(b => b.id === bill.id);

        if (existingIndex >= 0) {
            bills[existingIndex] = bill;
        } else {
            bills.push(bill);
        }

        await chrome.storage.local.set({ [STORAGE_KEY]: bills });
    },

    async getBills(): Promise<XeroBill[]> {
        const result = await chrome.storage.local.get(STORAGE_KEY);
        return (result[STORAGE_KEY] as XeroBill[]) || [];
    },

    async getBill(id: string): Promise<XeroBill | null> {
        const bills = await this.getBills();
        return bills.find(b => b.id === id) || null;
    },

    async deleteBill(id: string): Promise<void> {
        const bills = await this.getBills();
        const filtered = bills.filter(b => b.id !== id);
        await chrome.storage.local.set({ [STORAGE_KEY]: filtered });
    },

    async updateBillStatus(id: string, status: XeroBill['status']): Promise<void> {
        const bill = await this.getBill(id);
        if (bill) {
            bill.status = status;
            await this.saveBill(bill);
        }
    }
};
