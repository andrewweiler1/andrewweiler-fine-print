import * as Clipboard from 'expo-clipboard';
import { useCallback, useEffect, useState } from 'react';
import { Alert, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Button, H1, P } from '@/components/ui';
import { feedUrls } from '@/lib/calendar';
import { getProfile, type Profile } from '@/lib/data';
import { disablePush, enablePush } from '@/lib/push';
import { INBOUND_DOMAIN, supabase } from '@/lib/supabase';
import { serif, useTheme } from '@/lib/theme';

const GUIDES: [string, string[]][] = [
  ['Gmail', [
    'On a computer, open Gmail, then Settings (gear) → See all settings → Forwarding and POP/IMAP.',
    'Choose "Add a forwarding address" and paste your Fine Print address. Gmail emails a confirmation code to it; it will appear on your To do screen within a minute.',
    'Enter the code in Gmail. Leave automatic forwarding OFF.',
    'Now create a filter (search box → Show search options) for the senders you care about, e.g. from:(teamsnap.com OR school.org OR airbnb.com OR hertz.com) or words like "confirmation", "receipt", "renew", "practice". Choose "Forward it to" your Fine Print address.',
    'Anything else: just forward the email to your Fine Print address by hand.',
  ]],
  ['Outlook', [
    'Outlook on the web: Settings → Mail → Rules → Add new rule.',
    'Set conditions (from a coach, school, airline, hotel; or subject includes "confirmation", "receipt", "renewal", "schedule").',
    'Action: Forward to → your Fine Print address. Save.',
    'Work accounts: your company may block forwarding to outside addresses. Forward individual emails by hand instead.',
  ]],
  ['iCloud Mail', [
    'On iCloud.com: Mail → Settings (gear) → Rules → Add a Rule.',
    'Pick a condition, then "Forward to" your Fine Print address.',
    'On iPhone you can also open any email, tap Forward, and send it to your Fine Print address.',
  ]],
  ['Anything else', ['Forward any email, or paste its text on the Add tab.']],
];

export default function SettingsScreen() {
  const { c } = useTheme();
  const [p, setP] = useState<Profile | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [log, setLog] = useState<{ subject: string | null; items_found: number; status: string; received_at: string }[]>([]);
  const [pushBusy, setPushBusy] = useState(false);

  const load = useCallback(async () => {
    setP(await getProfile());
    const { data } = await supabase.from('inbound_emails').select('subject, items_found, status, received_at').order('received_at', { ascending: false }).limit(8);
    setLog(data ?? []);
  }, []);
  useEffect(() => { load(); }, [load]);

  if (!p) return <View style={{ flex: 1, backgroundColor: c.bg, padding: 18 }}><P mute>Loading…</P></View>;

  const address = `${p.inbox_token}@${INBOUND_DOMAIN}`;
  const feed = feedUrls(p.calendar_token);
  const go = (url: string) => Linking.openURL(url).catch(() => Alert.alert("Couldn't open that link."));
  const rotate = (which: 'inbox' | 'calendar') =>
    Alert.alert(
      which === 'inbox' ? 'Get a new forwarding address?' : 'Get a new calendar link?',
      which === 'inbox' ? 'The old address stops working. Update your forwarding rules after.' : 'Calendars subscribed to the old link stop updating. Subscribe again after.',
      [{ text: 'Cancel', style: 'cancel' }, { text: 'Change it', style: 'destructive', onPress: async () => { await supabase.rpc('rotate_token', { which }); load(); } }],
    );
  const togglePush = async () => {
    setPushBusy(true);
    try {
      if (p.push_token) await disablePush(p.id);
      else {
        const r = await enablePush(p.id);
        if (r === 'denied') Alert.alert('Notifications are off', 'Turn them on for Fine Print in your phone\'s Settings.');
        if (r === 'unsupported') Alert.alert('Use a real phone', 'Push notifications need a physical device.');
      }
      await load();
    } finally {
      setPushBusy(false);
    }
  };

  return (
    <ScrollView style={{ backgroundColor: c.bg }} contentContainerStyle={{ padding: 18, paddingBottom: 60, gap: 10 }}>
      <H1>Your forwarding address</H1>
      <P mute>Anything sent here is read, turned into items, and then discarded. The email itself is not kept.</P>
      <Pressable onPress={() => Clipboard.setStringAsync(address).then(() => Alert.alert('Copied', address))} style={[s.addr, { backgroundColor: c.pale }]}>
        <Text style={[s.addrText, { color: c.ink }]} selectable>{address}</Text>
        <Text style={{ color: c.mute, fontSize: 13 }}>Tap to copy</Text>
      </Pressable>
      {GUIDES.map(([name, steps]) => (
        <View key={name} style={{ borderTopWidth: 1, borderTopColor: c.rule }}>
          <Pressable onPress={() => setOpen(open === name ? null : name)} style={s.guideHead} accessibilityRole="button" accessibilityState={{ expanded: open === name }}>
            <Text style={{ color: c.ink, fontSize: 16, fontWeight: '600' }}>Set up {name}</Text>
            <Text style={{ color: c.mute, fontSize: 18 }}>{open === name ? '−' : '+'}</Text>
          </Pressable>
          {open === name ? steps.map((t, i) => <P key={i} style={{ marginBottom: 8 }}>{i + 1}. {t}</P>) : null}
        </View>
      ))}
      {log.length ? (
        <View style={{ marginTop: 8 }}>
          <P mute style={{ marginBottom: 4 }}>Recently received</P>
          {log.map((l, i) => (
            <P key={i} mute>
              {new Date(l.received_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} · {l.subject || '(no subject)'} · {l.status === 'failed' ? 'could not be read' : l.status === 'gmail_confirmation' ? 'Gmail confirmation' : `${l.items_found} added`}
            </P>
          ))}
        </View>
      ) : null}

      <H1 style={{ marginTop: 28 }}>Put it all on your calendar</H1>
      <P mute>Subscribe once. Every practice, game, return time and deadline shows up on its own and stays updated.</P>
      {Platform.OS !== 'android' ? <Button label="Apple Calendar" onPress={() => go(feed.apple)} /> : null}
      <Button label="Google Calendar" ghost={Platform.OS !== 'android'} onPress={() => go(feed.google)} />
      <Button label="Outlook.com (personal)" ghost onPress={() => go(feed.outlook)} />
      <Button label="Outlook (work or school)" ghost onPress={() => go(feed.outlookWork)} />
      <Button label="Copy calendar link" ghost onPress={() => Clipboard.setStringAsync(feed.https).then(() => Alert.alert('Copied', 'Paste it into any calendar app as a subscription.'))} />
      <P mute>Google Calendar refreshes subscribed calendars every few hours; Apple and Outlook more often.</P>

      <H1 style={{ marginTop: 28 }}>Reminders</H1>
      <P mute>A short note at 7am with what's on today and what's due soon, plus a ping when a forwarded email adds something.</P>
      <Button label={p.push_token ? 'Turn off notifications' : 'Turn on notifications'} ghost={!!p.push_token} busy={pushBusy} onPress={togglePush} />

      <H1 style={{ marginTop: 28 }}>Account</H1>
      <Button label="Get a new forwarding address" ghost onPress={() => rotate('inbox')} />
      <Button label="Get a new calendar link" ghost onPress={() => rotate('calendar')} />
      <Button label="Sign out" ghost onPress={() => supabase.auth.signOut()} />
    </ScrollView>
  );
}

const s = StyleSheet.create({
  addr: { padding: 16, gap: 4 },
  addrText: { fontFamily: serif, fontWeight: '600', fontSize: 20 },
  guideHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 48 },
});
