import { useState, useEffect, useCallback } from 'react';
import { Alert, BackHandler } from 'react-native';
import { draft, purchase, type Invoice } from './model';
import { files, samplePDF, type Source } from './files';

export function usePurchases() {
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
      const list: Invoice[] = data.records.map(json =>
        purchase(JSON.parse(json)),
      );
      setRecords(list.sort((a, b) => b.created - a.created));
      setRoot(data.root);
    });
  }, [run]);
  useEffect(() => {
    load();
  }, [load]);

  function pick(source: Source) {
    run('Attaching invoice…', async () => {
      const attachment = await files.importInvoice(
        source,
        source === 'sample' ? samplePDF() : '',
      );
      if (attachment) setCurrent(draft(attachment));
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
    const next = purchase({
      ...current,
      items: current.items.map(item =>
        item.warranty === 'yes' ? item : { ...item, months: '', expiry: '' },
      ),
    });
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
  return {
    records,
    root,
    current,
    setCurrent,
    busy,
    previous,
    load,
    pick,
    save,
    close,
    remove,
  };
}
