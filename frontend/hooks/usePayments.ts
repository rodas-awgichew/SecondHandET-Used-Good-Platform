import { useMutation } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { VerifyPaymentResponse } from "@/types";

// Called by the payment success/return page after Chapa redirects the
// browser back. Deliberately sends ONLY tx_ref — never a client-reported
// status — because the backend always asks Chapa directly what actually
// happened; a status param here would just be something to spoof.
export function useVerifyPayment() {
  return useMutation({
    retry: false,
    mutationFn: (txRef: string) =>
      api.post<VerifyPaymentResponse>("/payments/verify", { tx_ref: txRef }),
  });
}