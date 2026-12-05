import { Alert, FlatList, StyleSheet, Text, View } from 'react-native';
import { Button, H1, P } from '@/components/ui';
import { deleteItem, updateItem, useItems } from '@/lib/data';
import { amountText, areaOf, catLabel, money, whenText, type Item } from '@/lib/model';
import { useTheme } from '@/lib/theme';

const order = { open: 0, done: 1, dismissed: 2 } as const;

export default function LedgerScreen() {
  const { c, areaColor } = useTheme();
  const { items } = useItems();
  const sorted = [...items].sort((a, b) => order[a.status] - order[b.status] || areaOf(a).localeCompare(areaOf(b)));
  const recovered = items.reduce((a, x) => a + Number(x.recovered || 0), 0);

  const remove = (x: Item) =>
    Alert.alert('Delete this item?', x.title, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => deleteItem(x.id).catch(() => Alert.alert("Couldn't delete that.")) },
    ]);

  return (
    <FlatList
      style={{ backgroundColor: c.bg }}
      contentContainerStyle={{ padding: 18, paddingBottom: 48 }}
      data={sorted}
      keyExtractor={(x) => x.id}
      ListHeaderComponent={
        <View style={{ marginBottom: 8 }}>
          <H1>Everything you've agreed to</H1>
          <P mute>Every item, including finished and dismissed ones.{recovered ? ` Recovered so far: ${money(recovered)}.` : ''}</P>
        </View>
      }
      ListEmptyComponent={<P mute>Nothing here yet.</P>}
      renderItem={({ item: x }) => (
        <View style={[s.row, { borderTopColor: c.rule }]}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: areaColor(areaOf(x)), fontSize: 12, fontWeight: '600' }}>{catLabel(x)}</Text>
            <Text style={{ color: c.ink, fontSize: 16, fontWeight: '600', opacity: x.status === 'open' ? 1 : 0.6 }}>{x.title}</Text>
            <Text style={{ color: c.mute, fontSize: 13 }}>
              {[x.who, x.vendor, amountText(x), whenText(x), x.status === 'open' ? '' : x.status === 'done' ? 'Done' + (Number(x.recovered) ? ` · ${money(x.recovered)} back` : '') : 'Dismissed'].filter(Boolean).join(' · ')}
            </Text>
          </View>
          <View style={{ gap: 6 }}>
            {x.status !== 'open' ? <Button label="Reopen" ghost style={s.small} onPress={() => updateItem(x.id, { status: 'open', recovered: 0 }).catch(() => {})} /> : null}
            <Button label="Delete" ghost style={s.small} onPress={() => remove(x)} />
          </View>
        </View>
      )}
    />
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', gap: 12, paddingVertical: 12, borderTopWidth: 1 },
  small: { minHeight: 36, paddingHorizontal: 10 },
});
