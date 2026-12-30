export const VIDEO_ROOM_PORT = Symbol('VIDEO_ROOM_PORT');

/** What a browser needs to enter a room; the token only opens that room. */
export interface VideoRoomAccess {
  url: string;
  token: string;
}

export interface VideoRoomGuest {
  /** One seat per identity: entering twice replaces the first. */
  identity: string;
  name: string;
  /** The mentor: in a group she is the only one who shares her screen. */
  host: boolean;
  canShareScreen: boolean;
  /** The token stops opening the room after this. */
  until: Date;
}

/** Rooms on a video server (ADR-030). */
export interface VideoRoomPort {
  /** False without credentials: 1:1 calls then go peer to peer. */
  readonly enabled: boolean;
  access(room: string, guest: VideoRoomGuest): VideoRoomAccess;
  /** Disconnects everybody. Never throws: the booking change already happened. */
  close(room: string): Promise<void>;
  /** False if the video server did not answer. Never throws. */
  remove(room: string, identity: string): Promise<boolean>;
  /** Mutes every microphone but one; people can turn theirs on again. */
  muteOthers(room: string, keepIdentity: string): Promise<void>;
}

export function sessionRoom(sessionId: string): string {
  return `session-${sessionId}`;
}
