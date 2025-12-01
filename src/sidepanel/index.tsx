import React from 'react'
import ReactDOM from 'react-dom/client'
import { Providers } from '@/providers'
import { SettingsPanel } from '@/components/SettingsPanel'
import { ExtractionView } from '@/components/ExtractionView'
import '@/index.css'

ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
        <Providers>
            <div className="min-h-screen bg-white">
                <div className="relative border-b bg-gradient-to-r from-blue-600 to-blue-700 text-white p-4">
                    <h1 className="text-lg font-bold">Gmail to Xero</h1>
                    <p className="text-sm text-blue-100">Extract & Export Bills</p>
                    <SettingsPanel />
                </div>
                <ExtractionView />
            </div>
        </Providers>
    </React.StrictMode>,
)
