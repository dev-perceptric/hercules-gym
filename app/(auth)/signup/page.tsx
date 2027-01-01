import { SignupForm } from '@/components/auth/signup-form';
import { Dumbbell } from 'lucide-react';

export default function SignupPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-10 p-6">
      <div className="flex items-center gap-2">
        <Dumbbell className="size-9 text-brand" />
        <span className="text-2xl font-bold">Hercules Gym</span>
      </div>
      <SignupForm />
    </main>
  );
}
