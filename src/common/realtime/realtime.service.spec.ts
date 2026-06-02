import { RealtimeService } from './realtime.service';

describe('RealtimeService', () => {
  it('queues emits until the Socket.IO server is bound', () => {
    const service = new RealtimeService();
    const emit = jest.fn();
    const to = jest.fn(() => ({ emit }));

    service.emit('user:user-1', 'booking.update', { bookingId: 'booking-1' });
    service.bind({ to } as any);

    expect(to).toHaveBeenCalledWith('user:user-1');
    expect(emit).toHaveBeenCalledWith('booking.update', {
      bookingId: 'booking-1',
    });
  });

  it('emits directly after binding', () => {
    const service = new RealtimeService();
    const emit = jest.fn();
    const to = jest.fn(() => ({ emit }));

    service.bind({ to } as any);
    service.emit('booking:booking-1', 'status.change', { to: 'ON_WAY' });

    expect(to).toHaveBeenCalledWith('booking:booking-1');
    expect(emit).toHaveBeenCalledWith('status.change', { to: 'ON_WAY' });
  });
});
