import React from 'react'
import ReactDOM from 'react-dom/client'
import { Providers } from '@/providers'
import { HistoryTable } from '@/components/HistoryTable'
import '@/index.css'

ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
        <Providers>
            <div className="container mx-auto p-8 max-w-6xl">
                <div className="mb-8">
                    <h1 className="text-3xl font-bold text-gray-900">Export History</h1>
                    <p className="text-gray-600 mt-1">View and manage your extracted bills</p>
                </div>
                <HistoryTable />
            </div>
        </Providers>
    </React.StrictMode>,
)
