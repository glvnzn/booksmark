import { useState, useEffect } from 'react';
import ApiKeySetup from './components/ApiKeySetup';
import BookmarkOrganizer from './components/BookmarkOrganizer';

function App() {
  const [apiKey, setApiKey] = useState<string>('');
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // Load saved API key from Chrome storage
    chrome.storage.local.get(['openaiApiKey'], (result: { openaiApiKey?: string }) => {
      if (result.openaiApiKey) {
        setApiKey(result.openaiApiKey as string);
      }
      setIsLoading(false);
    });
  }, []);

  const handleSaveApiKey = (key: string) => {
    chrome.storage.local.set({ openaiApiKey: key }, () => {
      setApiKey(key);
    });
  };

  if (isLoading) {
    return (
      <div className="w-96 h-[500px] flex items-center justify-center bg-gray-50">
        <div className="text-gray-500">Loading...</div>
      </div>
    );
  }

  return (
    <div className="w-96 h-[500px] bg-gray-50">
      {!apiKey ? (
        <ApiKeySetup onSave={handleSaveApiKey} />
      ) : (
        <BookmarkOrganizer apiKey={apiKey} onResetApiKey={() => setApiKey('')} />
      )}
    </div>
  );
}

export default App;
