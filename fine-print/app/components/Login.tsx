import { useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, H1, P } from '@/components/ui';
import { configured, supabase } from '@/lib/supabase';
import { serif, useTheme } from '@/lib/theme';

/** Sign in with a 6-digit code sent by email (no passwords, no deep links). */
export function Login() {
  const { c } = useTheme();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  const send = async () => {
    setBusy(true);
    setMsg('');
    const { error } = await supabase.auth.signInWithOtp({ email: email.trim() });
    setBusy(false);
    if (error) setMsg(error.message);
    else setSent(true);
  };
  const verify = async () => {
    setBusy(true);
    setMsg('');
    const { error } = await supabase.auth.verifyOtp({ email: email.trim(), token: code.trim(), type: 'email' });
    setBusy(false);
    if (error) setMsg('That code didn\'t work. Check it, or send a new one.');
  };

  const input = [s.input, { color: c.ink, borderColor: c.rule }];
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={s.wrap}>
        <View style={[s.tab, { backgroundColor: c.red }]}><Text style={s.tabText}>Fine Print</Text></View>
        <H1 style={{ fontSize: 34, lineHeight: 38, marginTop: 24 }}>Never miss what you agreed to.</H1>
        <P mute style={{ marginBottom: 20 }}>Trials, renewals, rental returns, lodging balances, practices and games, and the follow-ups you promised.</P>
        {!configured ? (
          <P style={{ color: c.red }}>Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY in app/.env, then restart.</P>
        ) : !sent ? (
          <>
            <TextInput style={input} placeholder="you@example.com" placeholderTextColor={c.mute} autoCapitalize="none" autoComplete="email" keyboardType="email-address" value={email} onChangeText={setEmail} onSubmitEditing={send} />
            <Button label="Email me a sign-in code" onPress={send} busy={busy} disabled={!/.+@.+\..+/.test(email)} />
          </>
        ) : (
          <>
            <P mute>We sent a 6-digit code to {email}.</P>
            <TextInput style={input} placeholder="123456" placeholderTextColor={c.mute} keyboardType="number-pad" autoComplete="one-time-code" value={code} onChangeText={setCode} onSubmitEditing={verify} maxLength={10} />
            <Button label="Sign in" onPress={verify} busy={busy} disabled={code.trim().length < 6} />
            <Button label="Use a different email" ghost onPress={() => { setSent(false); setCode(''); }} />
          </>
        )}
        {msg ? <P style={{ color: c.red, marginTop: 8 }}>{msg}</P> : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  wrap: { flex: 1, padding: 24, gap: 10, justifyContent: 'center' },
  tab: { alignSelf: 'flex-start', paddingHorizontal: 14, paddingVertical: 10 },
  tabText: { color: '#fff', fontFamily: serif, fontWeight: '600', fontSize: 15 },
  input: { borderWidth: 1, borderRadius: 2, paddingHorizontal: 12, minHeight: 48, fontSize: 16 },
});
