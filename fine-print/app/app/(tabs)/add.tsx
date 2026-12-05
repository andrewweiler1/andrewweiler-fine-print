import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Button, Chip, H1, P } from '@/components/ui';
import { addItems, extractFromText } from '@/lib/data';
import { amountText, AREAS, areaOf, CATS, catLabel, whenText, type Area, type NewItem } from '@/lib/model';
import { useTheme } from '@/lib/theme';

export default function AddScreen() {
  const { c, areaColor } = useTheme();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [found, setFound] = useState<NewItem[]>([]);
  const [keep, setKeep] = useState<boolean[]>([]);

  // Manual entry
  const [title, setTitle] = useState('');
  const [cat, setCat] = useState('bill');
  const [deadline, setDeadline] = useState('');
  const [amount, setAmount] = useState('');
  const [who, setWho] = useState('');
  const [step, setStep] = useState('');

  const input = [s.input, { color: c.ink, borderColor: c.rule }];

  const scan = async () => {
    setBusy(true);
    setMsg('Reading…');
    try {
      const items = await extractFromText(text);
      setFound(items);
      setKeep(items.map(() => true));
      setMsg(items.length ? `Found ${items.length}. Untick anything you don't want.` : 'Nothing to track in that text.');
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Couldn't read that.");
    } finally {
      setBusy(false);
    }
  };
  const save = async () => {
    try {
      await addItems(found.filter((_, i) => keep[i]).map((x) => ({ ...x, source: 'paste' })));
      setFound([]); setText(''); setMsg('');
      router.navigate('/');
    } catch {
      setMsg("Those didn't save. Try again.");
    }
  };
  const addManual = async () => {
    const validDate = /^\d{4}-\d{2}-\d{2}$/.test(deadline.trim());
    try {
      await addItems([{
        title: title.trim(), cat, vendor: null, amount: Number(amount) || 0, per: null, dir: Number(amount) ? 'cost' : 'none',
        deadline: validDate ? deadline.trim() : null, starts_at: null, ends_at: null, location: null, who: who.trim() || null, rrule: null, step: step.trim() || null,
        source: 'manual',
      } as NewItem & { source: string }]);
      setTitle(''); setDeadline(''); setAmount(''); setWho(''); setStep('');
      router.navigate('/');
    } catch {
      setMsg("That didn't save. Try again.");
    }
  };

  return (
    <ScrollView style={{ backgroundColor: c.bg }} contentContainerStyle={{ padding: 18, paddingBottom: 60, gap: 10 }} keyboardShouldPersistTaps="handled">
      <H1>Paste an email or receipt</H1>
      <P mute>Anything: an order confirmation, a team schedule, a hotel booking, a request from your boss. Forwarded emails are added automatically; see Setup.</P>
      <TextInput style={[input, { minHeight: 150, textAlignVertical: 'top', paddingTop: 12 }]} multiline placeholder="Paste the full text here…" placeholderTextColor={c.mute} value={text} onChangeText={setText} />
      <Button label="Find what's in it" onPress={scan} busy={busy} disabled={!text.trim()} />
      {msg ? <P mute>{msg}</P> : null}

      {found.map((x, i) => (
        <Pressable key={i} onPress={() => setKeep((k) => k.map((v, j) => (j === i ? !v : v)))} style={[s.found, { borderTopColor: c.rule }]} accessibilityRole="checkbox" accessibilityState={{ checked: keep[i] }}>
          <View style={[s.box, { borderColor: c.ink, backgroundColor: keep[i] ? c.ink : 'transparent' }]}>
            {keep[i] ? <Text style={{ color: c.onInk, fontWeight: '700' }}>✓</Text> : null}
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ color: areaColor(areaOf(x)), fontSize: 13, fontWeight: '600' }}>{catLabel(x)}</Text>
            <Text style={{ color: c.ink, fontSize: 16, fontWeight: '600' }}>{x.title}</Text>
            <Text style={{ color: c.mute, fontSize: 14 }}>{[x.who, x.vendor, amountText(x), whenText(x)].filter(Boolean).join(' · ')}</Text>
            {x.step ? <Text style={{ color: c.ink, fontSize: 14, marginTop: 2 }}>{x.step}</Text> : null}
          </View>
        </Pressable>
      ))}
      {found.length ? <Button label="Add selected" onPress={save} disabled={!keep.some(Boolean)} /> : null}

      <H1 style={{ marginTop: 28 }}>Or add one by hand</H1>
      <TextInput style={input} placeholder="What is it? e.g. Gym membership renews" placeholderTextColor={c.mute} value={title} onChangeText={setTitle} />
      {(Object.keys(AREAS) as Area[]).map((a) => (
        <View key={a}>
          <P mute style={{ marginBottom: 6 }}>{AREAS[a]}</P>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {Object.entries(CATS).filter(([, v]) => v[1] === a).map(([k, v]) => (
              <Chip key={k} label={v[0]} on={cat === k} onPress={() => setCat(k)} />
            ))}
          </ScrollView>
        </View>
      ))}
      <TextInput style={input} placeholder="Deadline (YYYY-MM-DD)" placeholderTextColor={c.mute} value={deadline} onChangeText={setDeadline} keyboardType="numbers-and-punctuation" />
      <TextInput style={input} placeholder="Amount ($), if any" placeholderTextColor={c.mute} value={amount} onChangeText={setAmount} keyboardType="decimal-pad" />
      <TextInput style={input} placeholder="For whom (e.g. Maya)" placeholderTextColor={c.mute} value={who} onChangeText={setWho} />
      <TextInput style={input} placeholder="Next step" placeholderTextColor={c.mute} value={step} onChangeText={setStep} />
      <Button label="Add" onPress={addManual} disabled={!title.trim()} />
    </ScrollView>
  );
}

const s = StyleSheet.create({
  input: { borderWidth: 1, borderRadius: 2, paddingHorizontal: 12, minHeight: 48, fontSize: 16 },
  found: { flexDirection: 'row', gap: 12, paddingVertical: 12, borderTopWidth: 1 },
  box: { width: 24, height: 24, borderWidth: 2, borderRadius: 3, alignItems: 'center', justifyContent: 'center', marginTop: 2 },
});
