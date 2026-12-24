import React from 'react';
import { usePurchases } from './usePurchases';
import {
  ActivityIndicator,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import RefreshCw from 'lucide-react-native/icons/refresh-cw';
import { Home } from './screens/Home';
import { Review } from './screens/Review';

import { Button, green, ui } from './ui';

export function PurchaseManager() {
  const {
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
  } = usePurchases();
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
