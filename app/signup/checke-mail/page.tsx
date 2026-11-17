export default function CheckEmailPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
      <div className="w-full max-w-md bg-white p-8 rounded-lg shadow text-center">
        <h1 className="text-xl font-bold text-red-600 mb-2">Check your email</h1>
        <p className="text-gray-600">
          We sent you a confirmation link. Please verify your email before logging in.
        </p>
      </div>
    </div>
  )
}