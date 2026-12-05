import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';
import { Alert, Linking, StyleSheet, Text, TextInput, View } from 'react-native';
import { Button, P, Sheet } from '@/components/ui';
import { googleEventLink, outlookEventLink } from '@/lib/calendar';
import { draftFor, updateItem } from '@/lib/data';
import { amountText, areaOf, catLabel, daysLeft, dueText, whenText, type Item } from '@/lib/model';
import { serif, useTheme } from '@/lib/theme';

export function ItemCard({ x }: { x: Item }) {
  const { c, areaColor } = useTheme();
  const [cal, setCal] = useState(false);
  const [draft, setDraft] = useState<string | null>(null);
  const [drafting, setDrafting] = useState(false);
  const n = daysLeft(x);
  const hot = n !== null && n <= (x.starts_at ? 1 : 7);
  const area = areaOf(x);
  const hasDate = Boolean(x.starts_at || x.deadline);
  const canDraft = !x.starts_at || area === 'work';
  const amt = amountText(x);
  const sub = [x.who ? 'For ' + x.who : '', x.vendor ?? '', amt, whenText(x), x.location ?? '', x.rrule ? 'Repeats' : ''].filter(Boolean);

  const set = (patch: Partial<Item>) => updateItem(x.id, patch).catch(() => Alert.alert("That change didn't save. Try again."));
  const open = (url: string | null) => url && Linking.openURL(url).catch(() => Alert.alert("Couldn't open that link."));
  const makeDraft = async () => {
    setDraft('');
    setDrafting(true);
    try {
      setDraft(await draftFor(x.id));
    } catch (e) {
      setDraft(e instanceof Error ? e.message : "Couldn't write a draft right now.");
    } finally {
      setDrafting(false);
    }
  };

  return (
    <View style={[s.card, { borderTopColor: hot ? c.red : c.rule, borderTopWidth: hot ? 2 : 1 }]}>
      <View style={s.meta}>
        <Text style={{ color: area === 'work' ? c.mute : areaColor(area), fontWeight: '600', fontSize: 13 }}>
          ● {catLabel(x)}
        </Text>
        <Text style={{ color: hot ? c.red : c.mute, fontWeight: hot ? '600' : '400', fontSize: 13 }}>{dueText(x)}</Text>
      </View>
      <Text style={[s.title, { color: c.ink }]}>{x.title}</Text>
      {sub.length ? (
        <Text style={{ color: c.mute, fontSize: 15 }}>
          {sub.map((t, i) => (
            <Text key={i} style={t === amt ? { color: x.dir === 'owed' ? c.red : x.dir === 'cost' ? c.slate : c.mute, fontWeight: '600' } : undefined}>
              {i ? ' · ' : ''}{t}
            </Text>
          ))}
        </Text>
      ) : null}
      {x.step ? <P style={{ marginTop: 8 }}>{x.step}</P> : null}
      <View style={s.acts}>
        {hasDate ? <Button label="Add to calendar" onPress={() => setCal(true)} /> : null}
        {canDraft ? <Button label="Draft it for me" ghost={hasDate} onPress={makeDraft} /> : null}
        <Button label="Done" ghost onPress={() => set({ status: 'done', recovered: x.dir === 'owed' ? Number(x.amount) || 0 : 0 })} />
        <Button label="Not relevant" ghost onPress={() => set({ status: 'dismissed' })} />
      </View>

      <Sheet visible={cal} onClose={() => setCal(false)} title={x.title}>
        <P mute>{x.starts_at ? 'Adds this event' : 'Adds an all-day reminder on the deadline'}{x.rrule ? ', repeating as scheduled.' : '.'} Tip: subscribe to your Fine Print calendar in Settings and this happens automatically.</P>
        <Button label="Google Calendar" onPress={() => open(googleEventLink(x))} />
        <Button label="Outlook (work or school)" ghost onPress={() => open(outlookEventLink(x, 'outlook.office.com'))} />
        <Button label="Outlook.com (personal)" ghost onPress={() => open(outlookEventLink(x, 'outlook.live.com'))} />
      </Sheet>

      <Sheet visible={draft !== null} onClose={() => setDraft(null)} title={x.title}>
        <P mute>Edit as needed, then copy and send.</P>
        <TextInput
          multiline
          value={drafting ? 'Writing…' : draft ?? ''}
          onChangeText={setDraft}
          editable={!drafting}
          style={[s.draft, { color: c.ink, borderColor: c.rule }]}
        />
        <Button label="Copy" disabled={drafting || !draft} onPress={() => Clipboard.setStringAsync(draft ?? '').then(() => Alert.alert('Copied'))} />
      </Sheet>
    </View>
  );
}

const s = StyleSheet.create({
  card: { paddingVertical: 18 },
  meta: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  title: { fontFamily: serif, fontWeight: '600', fontSize: 21, lineHeight: 26, marginTop: 6, marginBottom: 2 },
  acts: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  draft: { minHeight: 240, borderWidth: 1, borderRadius: 2, padding: 12, fontSize: 16, textAlignVertical: 'top' },
});
