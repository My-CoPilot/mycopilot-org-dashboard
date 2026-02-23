import apiClient from "./client";

export interface Trip {
  id: string;
  origin?: {
    address?: string;
    lat?: number;
    lng?: number;
  };
  destination?: {
    address?: string;
    lat?: number;
    lng?: number;
  };
  status: string;
  passengersCount?: number;
  price?: number;
  currency?: string;
  createdAt: string;
  updatedAt?: string;
  [key: string]: unknown;
}

export interface PaginatedTripsResponse {
  data: Trip[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

/**
 * Get all org trips (paginated).
 * The JWT carries org context so the backend filters by organizationId.
 */
export async function getOrgTrips(page = 1, limit = 20) {
  const { data } = await apiClient.get<PaginatedTripsResponse>(
    "/api/v1/trip/org",
    { params: { page, limit } }
  );
  return data;
}
