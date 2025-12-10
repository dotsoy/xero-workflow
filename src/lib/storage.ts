import type { XeroBill } from './types';

const STORAGE_KEY = 'xero_bills';

function readStorage(): XeroBill[] {
    try {
        const content = localStorage.getItem(STORAGE_KEY);
        if (!content) {
            return [];
        }
        return JSON.parse(content) as XeroBill[];
    } catch (error) {
        console.error('[Storage] Failed to read storage:', error);
        return [];
    }
}

function writeStorage(bills: XeroBill[]): void {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(bills));
}

export const storage = {
    async saveBill(bill: XeroBill): Promise<void> {
        const bills = await this.getBills();
        const existingIndex = bills.findIndex(b => b.id === bill.id);

        if (existingIndex >= 0) {
            bills[existingIndex] = bill;
        } else {
            bills.push(bill);
        }

        writeStorage(bills);
    },

    async getBills(): Promise<XeroBill[]> {
        return Promise.resolve(readStorage());
    },

    async getBill(id: string): Promise<XeroBill | null> {
        const bills = await this.getBills();
        return bills.find(b => b.id === id) || null;
    },

    async deleteBill(id: string): Promise<void> {
        const bills = await this.getBills();
        const filtered = bills.filter(b => b.id !== id);
        writeStorage(filtered);
    },

    async updateBillStatus(id: string, status: XeroBill['status']): Promise<void> {
        const bill = await this.getBill(id);
        if (bill) {
            bill.status = status;
            await this.saveBill(bill);
        }
    }
};
