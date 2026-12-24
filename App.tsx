import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { PurchaseManager } from './src/invoices/PurchaseManager';

export default function App() {
  return (
    <SafeAreaProvider>
      <PurchaseManager />
    </SafeAreaProvider>
  );
}
