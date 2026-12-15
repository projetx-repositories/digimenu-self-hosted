/**
 * Secure error handling utilities
 */
import { logger } from "@/utils/logger";

export interface SecureError {
  message: string;
  code?: string;
  field?: string;
}

export function createSecureError(
  message: string, 
  code?: string, 
  field?: string
): SecureError {
  return {
    message: sanitizeErrorMessage(message),
    code,
    field
  };
}

function sanitizeErrorMessage(message: string): string {
  // Remove potentially sensitive information from error messages
  return message
    .replace(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/g, '[EMAIL]')
    .replace(/\b\d{4}\s?\d{4}\s?\d{4}\s?\d{4}\b/g, '[CARD]')
    .replace(/\b\+?[1-9]\d{1,14}\b/g, '[PHONE]')
    .replace(/password|token|key|secret/gi, '[REDACTED]');
}

class OrderSubmissionError extends Error {
  constructor(message: string, readonly code: string) {
    super(message);
  }
}

const orderMessages: [RegExp, string][] = [
  [/coupon invalide|coupon.*expir/i, "Ce code promo n'est plus valable."],
  [/montant minimum du coupon/i, "Le panier n'atteint pas le minimum du code promo."],
  [/coupon sans reduction/i, "Ce code promo ne s'applique pas à ce panier."],
  [/coupon modifie/i, "Le code promo a changé. Vérifiez-le à nouveau."],
  [/coupon indisponible pour ce mode/i, "Ce code ne fonctionne pas pour ce mode de commande."],
  [/coupon indisponible a cette heure/i, "Ce code n'est pas disponible maintenant."],
  [/limite du coupon atteinte pour ce client/i, "Vous avez déjà utilisé ce code."],
  [/panier non eligible au coupon/i, "Ajoutez un plat éligible pour utiliser ce code."],
  [/panier.*vide/i, "Ajoutez un plat au panier."],
  [/nom.*(caractères|requis)/i, "Saisissez un nom de deux lettres ou plus."],
  [/numéro|téléphone|format \+242/i, "Vérifiez le numéro et son indicatif."],
  [/adresse/i, "Précisez votre adresse de livraison (10 caractères minimum)."],
  [/sur place sont désactivées|mode de livraison invalide/i, "Choisissez un autre mode de commande."],
  [/table invalide/i, "Scannez le code QR de votre table."],
  [/addition précédente/i, "Demandez à l’équipe de clôturer l’addition précédente."],
  [/QR renouvelé/i, "Scannez le code QR actuel du restaurant."],
  [/vérifiez votre position/i, "Vérifiez votre position à table."],
  [/article indisponible/i, "Un plat est indisponible. Retirez-le du panier."],
  [/variant/i, "Vérifiez les options de votre plat."],
  [/quantité invalide|total de commande invalide/i, "Vérifiez les quantités du panier."],
  [/session|authentification|identité client/i, "Rechargez la page pour commander."],
  [/failed to fetch|networkerror|network request failed/i, "Vérifiez votre connexion et réessayez."],
];

export function handleOrderCreationError(error: unknown): Error {
  if (error instanceof OrderSubmissionError) return error;
  const detail = error && typeof error === "object" && "message" in error && typeof error.message === "string"
    ? error.message : "";
  const wait = detail.match(/Trop de tentatives.*attendre (\d+) minutes/i);
  if (wait) return new OrderSubmissionError(`Réessayez dans ${wait[1]} min.`, "RATE_LIMIT");
  const match = orderMessages.find(([pattern]) => pattern.test(detail));
  return match
    ? new OrderSubmissionError(match[1], "ORDER_VALIDATION_ERROR")
    : new OrderSubmissionError("Envoi impossible. Réessayez.", "GENERIC_ERROR");
}

export function handleValidationError(error: unknown): SecureError[] {
  logger.error("Validation error", { error });
  
  // Always return generic validation error messages
  return [
    createSecureError(
      'Veuillez vérifier les informations saisies et réessayer.',
      'VALIDATION_ERROR'
    )
  ];
}
