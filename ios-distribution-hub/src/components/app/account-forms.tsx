"use client";

import { ApiForm, Field } from "@/components/app/api-form";
import { Input } from "@/components/ui/input";

export const ProfileForm = ({ name }: { name: string }) => (
  <ApiForm action="/api/profile" method="PATCH" submit="Save" success="Profile saved">
    <Field label="Full name" name="full_name"><Input defaultValue={name} autoComplete="name" /></Field>
  </ApiForm>
);

export const PasswordForm = () => (
  <ApiForm action="/api/profile/password" submit="Change password" success="Password changed">
    <Field label="Current password" name="current_password"><Input type="password" autoComplete="current-password" /></Field>
    <Field label="New password" name="password" hint="At least 10 characters."><Input type="password" autoComplete="new-password" /></Field>
  </ApiForm>
);
