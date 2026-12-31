import ResendVerificationForm from './ResendVerificationForm';

export const metadata = {
  title: "Resend Verification | Florilegium",
  description: "Request a new Florilegium verification email",
};

export default function ResendVerificationPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4">
      <div className="w-full max-w-md bg-[#FCF9F2] rounded-lg shadow-xl border border-[#E5E0D8] p-10 relative overflow-hidden">

        <div className="text-center mb-8">
          <h1 className="text-3xl font-heading text-[#2C302E] mb-2">
            Need a new verification link?
          </h1>
          <p className="text-[#5C613E] font-serif italic text-sm">
            Enter the email tied to your account and we&apos;ll send a fresh one.
          </p>
        </div>

        <ResendVerificationForm />

      </div>
    </div>
  );
}
