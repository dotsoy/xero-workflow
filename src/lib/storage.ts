import { readTextFile, writeTextFile, mkdir, exists } from '@tauri-apps/plugin-fs';
import { appDataDir, join } from '@tauri-apps/api/path';
import type { XeroBill } from './types';

const STORAGE_FILE = 'xero_bills.json';

async function getStoragePath(): Promise<string> {
    const appDir = await appDataDir();
    // Ensure the app data directory exists
    if (!(await exists(appDir))) {
        await mkdir(appDir, { recursive: true });
    }
    return join(appDir, STORAGE_FILE);
}

async function readStorage(): Promise<XeroBill[]> {
    try {
        const path = await getStoragePath();
        if (!(await exists(path))) {
            return [];
        }
        const content = await readTextFile(path);
        return JSON.parse(content) as XeroBill[];
    } catch (error) {
        console.error('[Storage] Failed to read storage:', error);
        return [];
    }
}

async function writeStorage(bills: XeroBill[]): Promise<void> {
    const path = await getStoragePath();
    await writeTextFile(path, JSON.stringify(bills, null, 2));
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

        await writeStorage(bills);
    },

    async getBills(): Promise<XeroBill[]> {
        return readStorage();
    },

    async getBill(id: string): Promise<XeroBill | null> {
        const bills = await this.getBills();
        return bills.find(b => b.id === id) || null;
    },

    async deleteBill(id: string): Promise<void> {
        const bills = await this.getBills();
        const filtered = bills.filter(b => b.id !== id);
        await writeStorage(filtered);
    },

    async updateBillStatus(id: string, status: XeroBill['status']): Promise<void> {
        const bill = await this.getBill(id);
        if (bill) {
            bill.status = status;
            await this.saveBill(bill);
        }
    }
};
