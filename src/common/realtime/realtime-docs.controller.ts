import { Controller, Get } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { Public } from '../decorators/public.decorator';
import { CLIENT_EVENTS, SERVER_EVENTS, ERROR_CODES } from './events';

@ApiTags('realtime')
@Controller('v1/realtime')
export class RealtimeDocsController {
  @Public()
  @Get('events')
  @ApiOperation({
    summary:
      'Realtime API reference — Socket.IO events, payloads, rooms, and error codes',
    description: [
      'Connect to `{API_URL}/realtime` via Socket.IO with `auth: { token }` in the handshake.',
      '',
      '**Client → Server events** (emit with acknowledgement callback):',
      ...Object.entries(CLIENT_EVENTS).map(
        ([key, event]) => `  - \`${event}\` (${key})`,
      ),
      '',
      '**Server → Client events** (listen via `socket.on(event, handler)`):',
      ...Object.entries(SERVER_EVENTS).map(
        ([key, event]) => `  - \`${event}\` (${key})`,
      ),
      '',
      '**Error codes:**',
      ...Object.values(ERROR_CODES).map((code) => `  - \`${code}\``),
      '',
      '**Room conventions:**',
      '  - `user:{userId}` — auto-joined on connect',
      '  - `guard:{guardId}` — auto-joined for guards',
      '  - `company:{companyId}` — auto-joined for company users',
      '  - `booking:{bookingId}` — joined via `booking.join` event',
      '  - `platform:admin` — auto-joined for platform admins',
      '',
      'See the response schema below for all event payload shapes.',
    ].join('\n'),
  })
  @ApiResponse({
    status: 200,
    description: 'Realtime API event catalog',
    schema: {
      type: 'object',
      properties: {
        namespace: { type: 'string', example: '/realtime' },
        clientEvents: {
          type: 'object',
          description: 'Events the client emits to the server',
          properties: {
            'booking.join': {
              type: 'object',
              properties: {
                request: {
                  type: 'object',
                  properties: {
                    bookingId: { type: 'string', format: 'uuid' },
                  },
                },
                ack: {
                  type: 'object',
                  properties: {
                    ok: { type: 'boolean' },
                    error: {
                      type: 'object',
                      properties: {
                        errorCode: { type: 'string' },
                        message: { type: 'string' },
                      },
                    },
                  },
                },
              },
            },
            'location.update': {
              type: 'object',
              properties: {
                request: {
                  type: 'object',
                  properties: {
                    bookingId: { type: 'string', format: 'uuid' },
                    lat: { type: 'number' },
                    lng: { type: 'number' },
                    heading: { type: 'number', nullable: true },
                    at: { type: 'string', format: 'date-time', nullable: true },
                  },
                },
                ack: {
                  type: 'object',
                  properties: {
                    ok: { type: 'boolean' },
                    error: {
                      type: 'object',
                      properties: {
                        errorCode: { type: 'string' },
                        message: { type: 'string' },
                      },
                    },
                  },
                },
              },
            },
            'chat.send': {
              type: 'object',
              properties: {
                request: {
                  type: 'object',
                  properties: {
                    bookingId: { type: 'string', format: 'uuid' },
                    content: { type: 'string' },
                  },
                },
                ack: {
                  type: 'object',
                  properties: {
                    message: {
                      type: 'object',
                      properties: {
                        id: { type: 'string', format: 'uuid' },
                        bookingId: { type: 'string', format: 'uuid' },
                        senderUserId: { type: 'string', format: 'uuid' },
                        senderRole: { type: 'string', enum: ['GUARD', 'USER'] },
                        content: { type: 'string' },
                        sentAt: { type: 'string', format: 'date-time' },
                        readAt: {
                          type: 'string',
                          format: 'date-time',
                          nullable: true,
                        },
                      },
                    },
                    error: {
                      type: 'object',
                      properties: {
                        errorCode: { type: 'string' },
                        message: { type: 'string' },
                      },
                    },
                  },
                },
              },
            },
            'chat.read': {
              type: 'object',
              properties: {
                request: {
                  type: 'object',
                  properties: {
                    bookingId: { type: 'string', format: 'uuid' },
                    upTo: { type: 'string', format: 'uuid' },
                  },
                },
                ack: {
                  type: 'object',
                  properties: {
                    ok: { type: 'boolean' },
                    error: {
                      type: 'object',
                      properties: {
                        errorCode: { type: 'string' },
                        message: { type: 'string' },
                      },
                    },
                  },
                },
              },
            },
          },
        },
        serverEvents: {
          type: 'object',
          description: 'Events the server emits to the client',
          properties: {
            'booking.update': {
              type: 'object',
              properties: {
                bookingId: { type: 'string', format: 'uuid' },
                status: { type: 'string' },
                assignmentId: {
                  type: 'string',
                  format: 'uuid',
                  nullable: true,
                },
                vehicleId: { type: 'string', format: 'uuid', nullable: true },
                at: { type: 'string', format: 'date-time', nullable: true },
                retryEligible: { type: 'boolean', nullable: true },
              },
            },
            'status.change': {
              type: 'object',
              properties: {
                bookingId: { type: 'string', format: 'uuid' },
                from: { type: 'string' },
                to: { type: 'string' },
                at: { type: 'string', format: 'date-time' },
              },
            },
            'location.update': {
              type: 'object',
              properties: {
                bookingId: { type: 'string', format: 'uuid' },
                lat: { type: 'number' },
                lng: { type: 'number' },
                heading: { type: 'number' },
                at: { type: 'string', format: 'date-time' },
              },
            },
            'chat.message': {
              type: 'object',
              properties: {
                id: { type: 'string', format: 'uuid' },
                bookingId: { type: 'string', format: 'uuid' },
                senderUserId: { type: 'string', format: 'uuid' },
                senderRole: { type: 'string', enum: ['GUARD', 'USER'] },
                content: { type: 'string' },
                sentAt: { type: 'string', format: 'date-time' },
                readAt: { type: 'string', format: 'date-time', nullable: true },
              },
            },
            'dispatch.offer': {
              type: 'object',
              properties: {
                bookingId: { type: 'string', format: 'uuid' },
                attemptId: { type: 'string', format: 'uuid' },
                tierCode: { type: 'string' },
                vehicleCategoryCode: { type: 'string' },
                pickup: {
                  type: 'object',
                  properties: {
                    lat: { type: 'number' },
                    lng: { type: 'number' },
                  },
                },
                distanceKm: { type: 'number' },
                payoutEstimateMinor: { type: 'number', nullable: true },
                expiresAt: { type: 'string', format: 'date-time' },
              },
            },
            'dispatch.revoked': {
              type: 'object',
              properties: {
                bookingId: { type: 'string', format: 'uuid' },
                attemptId: { type: 'string', format: 'uuid' },
              },
            },
            'sos.fired': {
              type: 'object',
              properties: {
                sosId: { type: 'string', format: 'uuid' },
                bookingId: { type: 'string', format: 'uuid' },
                userId: { type: 'string', format: 'uuid' },
                userName: { type: 'string' },
                phone: { type: 'string' },
                lat: { type: 'number' },
                lng: { type: 'number' },
                firedAt: { type: 'string', format: 'date-time' },
              },
            },
            'sos.ack': {
              type: 'object',
              properties: {
                sosId: { type: 'string', format: 'uuid' },
                by: { type: 'string', format: 'uuid' },
                at: { type: 'string', format: 'date-time' },
              },
            },
            'extend.request': {
              type: 'object',
              properties: {
                bookingId: { type: 'string', format: 'uuid' },
                pendingExtension: {
                  type: 'object',
                  properties: {
                    extraMinutes: { type: 'number' },
                    requestedAt: { type: 'string', format: 'date-time' },
                    expiresAt: { type: 'string', format: 'date-time' },
                  },
                },
              },
            },
            'extend.resolved': {
              type: 'object',
              properties: {
                bookingId: { type: 'string', format: 'uuid' },
                accepted: { type: 'boolean' },
                reason: { type: 'string', nullable: true },
                newPricing: { type: 'object', nullable: true },
              },
            },
            'company.verification-needed': {
              type: 'object',
              properties: {
                companyId: { type: 'string', format: 'uuid' },
                name: { type: 'string' },
              },
            },
            'vehicle.assign-needed': {
              type: 'object',
              properties: {
                bookingId: { type: 'string', format: 'uuid' },
                guardId: { type: 'string', format: 'uuid' },
                assignmentId: { type: 'string', format: 'uuid' },
                currentVehicleId: {
                  type: 'string',
                  format: 'uuid',
                  nullable: true,
                },
              },
            },
          },
        },
        rooms: {
          type: 'object',
          properties: {
            'user:{userId}': {
              type: 'string',
              description: 'Auto-joined on connect',
            },
            'guard:{guardId}': {
              type: 'string',
              description: 'Auto-joined for guards',
            },
            'company:{companyId}': {
              type: 'string',
              description: 'Auto-joined for company users',
            },
            'booking:{bookingId}': {
              type: 'string',
              description: 'Joined via booking.join event',
            },
            'platform:admin': {
              type: 'string',
              description: 'Auto-joined for platform admins',
            },
          },
        },
        errorCodes: {
          type: 'object',
          properties: {
            TOKEN_INVALID: {
              type: 'string',
              description: 'Missing or invalid auth token',
            },
            FORBIDDEN_NOT_PARTICIPANT: {
              type: 'string',
              description: 'Not a participant in this booking',
            },
            LOCATION_UPDATE_REJECTED: {
              type: 'string',
              description: 'Invalid location data',
            },
            CHAT_INVALID_CONTENT: {
              type: 'string',
              description: 'Message empty or too long',
            },
            MESSAGE_NOT_FOUND: {
              type: 'string',
              description: 'upTo message ID not found',
            },
            CHAT_BOOKING_NOT_ACTIVE: {
              type: 'string',
              description: 'Chat closed for this booking status',
            },
          },
        },
      },
    },
  })
  getEvents() {
    return {
      namespace: '/realtime',
      clientEvents: CLIENT_EVENTS,
      serverEvents: SERVER_EVENTS,
      rooms: {
        'user:{userId}': 'Auto-joined on connect',
        'guard:{guardId}': 'Auto-joined for guards',
        'company:{companyId}': 'Auto-joined for company users',
        'booking:{bookingId}': 'Joined via booking.join event',
        'platform:admin': 'Auto-joined for platform admins',
      },
      errorCodes: ERROR_CODES,
    };
  }
}
