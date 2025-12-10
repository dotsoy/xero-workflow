import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ExtractionView, ToastProvider } from './components/ExtractionView';
import './App.css';

const queryClient = new QueryClient({
    defaultOptions: {
        queries: {
            staleTime: 1000 * 60 * 5, // 5 minutes
            retry: 1,
        },
    },
});

function App() {
    return (
        <QueryClientProvider client={queryClient}>
            <ToastProvider>
                <ExtractionView />
            </ToastProvider>
        </QueryClientProvider>
    );
}

export default App;
