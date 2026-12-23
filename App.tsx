import React, { useEffect, useState, useCallback } from 'react';
import {
  ActivityIndicator,
  Alert,
  BackHandler,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import RefreshCw from 'lucide-react-native/icons/refresh-cw';
import { Home } from './src/invoices/Home';
import { Review } from './src/invoices/Review';
import { draft, type Invoice } from './src/invoices/model';
import { files, samplePDF, type Source } from './src/invoices/files';
import { Button, green, ui } from './src/invoices/ui';

function Manager() {
  const [records, setRecords] = useState<Invoice[]>([]);
  const [root, setRoot] = useState('');
  const [current, setCurrent] = useState<Invoice | null>(null);
  const [busy, setBusy] = useState('Loading purchases…');
  const previous = records.find(record => record.id === current?.id);

  const run = useCallback(
    async (message: string, work: () => Promise<void>) => {
      setBusy(message);
      try {
        await work();
      } catch (error) {
        Alert.alert(
          'Invoice error',
          error instanceof Error ? error.message : 'Please try again.',
        );
      } finally {
        setBusy('');
      }
    },
    [],
  );
  const load = useCallback(() => {
    run('Loading purchases…', async () => {
      const data = await files.library();
      const list: Invoice[] = data.records.map(json => JSON.parse(json));
      setRecords(list.sort((a, b) => b.created - a.created));
      setRoot(data.root);
    });
  }, [run]);
  useEffect(() => {
    load();
  }, [load]);

  function pick(source: Source) {
    run('Reading invoice…', async () => {
      const scan = await files.importInvoice(
        source,
        source === 'sample' ? samplePDF() : '',
      );
      if (scan) setCurrent(draft(scan));
    });
  }
  function close() {
    if (!current || previous === current) return setCurrent(null);
    Alert.alert(
      previous ? 'Discard changes?' : 'Discard this import?',
      previous
        ? 'The saved purchase will stay unchanged.'
        : 'The original file on your device will stay unchanged.',
      [
        { text: 'Keep editing', style: 'cancel' },
        {
          text: 'Discard',
          style: 'destructive',
          onPress: () =>
            run('Discarding…', async () => {
              if (!previous) await files.remove(current.id);
              setCurrent(null);
            }),
        },
      ],
    );
  }
  useEffect(() => {
    const listener = BackHandler.addEventListener('hardwareBackPress', () => {
      if (busy) return true;
      if (!current) return false;
      close();
      return true;
    });
    return () => listener.remove();
  });
  function save() {
    if (!current) return;
    const next = {
      ...current,
      items: current.items.map(item =>
        item.warranty === 'yes' ? item : { ...item, months: '', expiry: '' },
      ),
    };
    run('Saving…', async () => {
      await files.save(next.id, JSON.stringify(next));
      setRecords(
        previous
          ? records.map(record => (record === previous ? next : record))
          : [next, ...records],
      );
      setCurrent(null);
    });
  }
  function remove() {
    if (!current) return;
    Alert.alert(
      'Delete invoice?',
      'This removes the saved file and all its products from LifeOS.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () =>
            run('Deleting…', async () => {
              await files.remove(current.id);
              setRecords(records.filter(record => record.id !== current.id));
              setCurrent(null);
            }),
        },
      ],
    );
  }
  return (
    <SafeAreaView style={ui.screen}>
      <StatusBar barStyle="dark-content" />
      {current ? (
        <Review
          root={root}
          record={current}
          isNew={!previous}
          change={setCurrent}
          save={save}
          back={close}
          remove={remove}
        />
      ) : root ? (
        <Home records={records} pick={pick} open={setCurrent} />
      ) : (
        !busy && (
          <View style={[ui.fill, ui.center]}>
            <Button
              label="Retry loading purchases"
              icon={RefreshCw}
              onPress={load}
            />
          </View>
        )
      )}
      {!!busy && (
        <View style={styles.progress} accessibilityLiveRegion="polite">
          <ActivityIndicator size="large" color={green} />
          <Text style={ui.text}>{busy}</Text>
        </View>
      )}
    </SafeAreaView>
  );
}
const styles = StyleSheet.create({
  progress: {
    ...StyleSheet.absoluteFill,
    ...ui.center,
    gap: 16,
    backgroundColor: 'rgba(250,251,248,0.96)',
  },
});
export default function App() {
  return (
    <SafeAreaProvider>
      <Manager />
    </SafeAreaProvider>
  );
}
