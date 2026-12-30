"use client";
import { Button } from "@/components/ui/button";
import { supabaseBrowser } from "@/lib/supabase-browser";

export const signOut = async () => { await supabaseBrowser().auth.signOut({ scope: "local" }); window.location.assign("/login"); };
export const SignOut = () => <Button variant="outline" onClick={signOut}>Sign out</Button>;
