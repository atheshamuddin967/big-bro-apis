export class SendMessageDto {
  content: string;
  receiverId: string;
  bookingId?: string;
  type?: string;
}
