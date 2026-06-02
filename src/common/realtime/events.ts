// ─── Client → Server Events ──────────────────────────────────────

export const CLIENT_EVENTS = {
  BOOKING_JOIN: 'booking.join',
  LOCATION_UPDATE: 'location.update',
  CHAT_SEND: 'chat.send',
  CHAT_READ: 'chat.read',
} as const;

export type ClientEvent = (typeof CLIENT_EVENTS)[keyof typeof CLIENT_EVENTS];

export interface BookingJoinPayload {
  bookingId: string;
}

export interface LocationUpdatePayload {
  bookingId: string;
  lat: number;
  lng: number;
  heading?: number;
  at?: string;
}

export interface ChatSendPayload {
  bookingId: string;
  content: string;
}

export interface ChatReadPayload {
  bookingId: string;
  upTo: string;
}

// ─── Server → Client Events ──────────────────────────────────────

export const SERVER_EVENTS = {
  BOOKING_UPDATE: 'booking.update',
  STATUS_CHANGE: 'status.change',
  LOCATION_UPDATE: 'location.update',
  CHAT_MESSAGE: 'chat.message',
  DISPATCH_OFFER: 'dispatch.offer',
  DISPATCH_REVOKED: 'dispatch.revoked',
  SOS_FIRED: 'sos.fired',
  SOS_ACK: 'sos.ack',
  EXTEND_REQUEST: 'extend.request',
  EXTEND_RESOLVED: 'extend.resolved',
  COMPANY_VERIFICATION_NEEDED: 'company.verification-needed',
  VEHICLE_ASSIGN_NEEDED: 'vehicle.assign-needed',
} as const;

export type ServerEvent = (typeof SERVER_EVENTS)[keyof typeof SERVER_EVENTS];

export interface BookingUpdatePayload {
  bookingId: string;
  status: string;
  assignmentId?: string;
  vehicleId?: string;
  at?: string;
  retryEligible?: boolean;
}

export interface StatusChangePayload {
  bookingId: string;
  from: string;
  to: string;
  at: string;
}

export interface LocationBroadcastPayload {
  bookingId: string;
  lat: number;
  lng: number;
  heading: number;
  at: string;
}

export interface ChatMessagePayload {
  id: string;
  bookingId: string;
  senderUserId: string;
  senderRole: 'GUARD' | 'USER';
  content: string;
  sentAt: string;
  readAt: string | null;
}

export interface DispatchOfferPayload {
  bookingId: string;
  attemptId: string;
  tierCode: string;
  vehicleCategoryCode: string;
  pickup: { lat: number; lng: number };
  distanceKm: number;
  payoutEstimateMinor: number | null;
  expiresAt: string;
}

export interface DispatchRevokedPayload {
  bookingId: string;
  attemptId: string;
}

export interface SosFiredPayload {
  sosId: string;
  bookingId: string;
  userId: string;
  userName: string;
  phone: string;
  lat: number;
  lng: number;
  firedAt: string;
}

export interface SosAckPayload {
  sosId: string;
  by: string;
  at: string;
}

export interface ExtendRequestPayload {
  bookingId: string;
  pendingExtension: {
    extraMinutes: number;
    requestedAt: string;
    expiresAt: string;
  };
}

export interface ExtendResolvedPayload {
  bookingId: string;
  accepted: boolean;
  reason?: string;
  newPricing?: unknown;
}

export interface CompanyVerificationNeededPayload {
  companyId: string;
  name: string;
}

export interface VehicleAssignNeededPayload {
  bookingId: string;
  guardId: string;
  assignmentId: string;
  currentVehicleId?: string;
}

// ─── Rooms ────────────────────────────────────────────────────────

export function roomUser(userId: string) {
  return `user:${userId}` as const;
}
export function roomGuard(guardId: string) {
  return `guard:${guardId}` as const;
}
export function roomCompany(companyId: string) {
  return `company:${companyId}` as const;
}
export function roomBooking(bookingId: string) {
  return `booking:${bookingId}` as const;
}
export const ROOM_PLATFORM_ADMIN = 'platform:admin';

// ─── Error Codes ─────────────────────────────────────────────────

export const ERROR_CODES = {
  TOKEN_INVALID: 'TOKEN_INVALID',
  FORBIDDEN_NOT_PARTICIPANT: 'FORBIDDEN_NOT_PARTICIPANT',
  LOCATION_UPDATE_REJECTED: 'LOCATION_UPDATE_REJECTED',
  CHAT_INVALID_CONTENT: 'CHAT_INVALID_CONTENT',
  MESSAGE_NOT_FOUND: 'MESSAGE_NOT_FOUND',
  CHAT_BOOKING_NOT_ACTIVE: 'CHAT_BOOKING_NOT_ACTIVE',
} as const;
