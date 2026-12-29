export interface Hotel {
    id: string;
    name: string;
    rooms: number;
    timezone: string;
}

export interface HotelEvent {
    id: string;
    timestamp: string;
    type: string;
    room: string;
    guest: string;
    description: string;
    status: string;
}

export interface Event {
    hotel: Hotel;
    note: string;
    events: HotelEvent[];
}