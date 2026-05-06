import React, { useEffect } from 'react';
import { useRouter } from 'next/router';
import Head from 'next/head';
import { supabase } from '../../lib/supabase';
import CookbookLogin from '../../components/cookbook/CookbookLogin';

const ALLOWED_EMAILS = ['stearns.justin1@gmail.com', 'mason@jarintel.ai'];

export default function CookbookLoginPage() {
  const router = useRouter();

  useEffect(() => {
    const checkSession = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (session && ALLOWED_EMAILS.includes(session.user.email)) {
        router.replace('/cookbook');
      }
    };
    checkSession();
  }, [router]);

  return (
    <>
      <Head>
        <title>Sign In - Cookbook</title>
      </Head>
      <CookbookLogin onSuccess={() => router.replace('/cookbook')} />
    </>
  );
}
