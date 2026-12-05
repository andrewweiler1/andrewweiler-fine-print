import type { Session } from '@supabase/supabase-js';
import { useCallback, useEffect, useState } from 'react';
import type { Item, NewItem } from './model';
import { supabase } from './supabase';

export function useSession() {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setReady(true);
    });
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);
  return { session, ready };
}

/** All of the user's items, kept live with Supabase Realtime. */
export function useItems() {
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    const { data, error } = await supabase.from('items').select('*').order('created_at', { ascending: false }).limit(1000);
    if (error) setError("Couldn't load your items. Pull to retry.");
    else {
      setError(null);
      setItems((data ?? []) as Item[]);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    reload();
    const ch = supabase
      .channel(`items-live-${Math.random().toString(36).slice(2)}`) // unique per screen
      .on('postgres_changes', { event: '*', schema: 'public', table: 'items' }, (p) => {
        setItems((prev) => {
          if (p.eventType === 'DELETE') return prev.filter((x) => x.id !== (p.old as Item).id);
          const row = p.new as Item;
          const i = prev.findIndex((x) => x.id === row.id);
          if (i === -1) return [row, ...prev];
          const next = prev.slice();
          next[i] = row;
          return next;
        });
      })
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [reload]);

  return { items, loading, error, reload, setItems };
}

export async function updateItem(id: string, patch: Partial<Item>) {
  const { error } = await supabase.from('items').update(patch).eq('id', id);
  if (error) throw error;
}
export async function deleteItem(id: string) {
  const { error } = await supabase.from('items').delete().eq('id', id);
  if (error) throw error;
}
export async function addItems(rows: (NewItem & { source?: string })[]) {
  if (!rows.length) return;
  const { error } = await supabase.from('items').insert(rows);
  if (error) throw error;
}

export type Profile = { id: string; inbox_token: string; calendar_token: string; timezone: string; push_token: string | null };
export async function getProfile(): Promise<Profile | null> {
  const { data } = await supabase.from('profiles').select('id, inbox_token, calendar_token, timezone, push_token').single();
  return (data as Profile) ?? null;
}

export async function extractFromText(text: string): Promise<NewItem[]> {
  const { data, error } = await supabase.functions.invoke('extract', { body: { text } });
  if (error) throw new Error("Couldn't read that right now. Try again.");
  return ((data as { items?: NewItem[] })?.items ?? []);
}
export async function draftFor(itemId: string): Promise<string> {
  const { data, error } = await supabase.functions.invoke('draft', { body: { itemId } });
  if (error) throw new Error("Couldn't write a draft right now.");
  return (data as { text?: string })?.text ?? '';
}
