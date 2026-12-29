export type AmenityCategory =
  | 'metro'
  | 'upcoming_metro'
  | 'hospital'
  | 'school'
  | 'it_park'
  | 'hub_mall';

export interface PuneAmenityPoint {
  id: string;
  name: string;
  category: AmenityCategory;
  coordinates: [number, number]; // [lng, lat]
  note: string;
}

// Exact coordinates sourced from Pune_Project/merge_infra.py, add_upcoming_metro.py,
// add_advanced_features.py, and add_final_masterpiece_features.py
export const PUNE_AMENITIES: PuneAmenityPoint[] = [
  // Operational Pune Metro (Line 1 & Line 2)
  { id: 'm-pcmc', name: 'PCMC Bhavan Metro', category: 'metro', coordinates: [73.7997, 18.6298], note: 'Purple Line Operational' },
  { id: 'm-sant', name: 'Sant Tukaram Nagar Metro', category: 'metro', coordinates: [73.8157, 18.6145], note: 'Purple Line Operational' },
  { id: 'm-bhosari', name: 'Bhosari Metro', category: 'metro', coordinates: [73.848, 18.621], note: 'Purple Line Operational' },
  { id: 'm-kasarwadi', name: 'Kasarwadi Metro', category: 'metro', coordinates: [73.858, 18.6045], note: 'Purple Line Operational' },
  { id: 'm-phugewadi', name: 'Phugewadi Metro', category: 'metro', coordinates: [73.865, 18.599], note: 'Purple Line Operational' },
  { id: 'm-dapodi', name: 'Dapodi Metro', category: 'metro', coordinates: [73.871, 18.589], note: 'Purple Line Operational' },
  { id: 'm-bopodi', name: 'Bopodi Metro', category: 'metro', coordinates: [73.864, 18.578], note: 'Purple Line Operational' },
  { id: 'm-khadki', name: 'Khadki Metro', category: 'metro', coordinates: [73.866, 18.567], note: 'Purple Line Operational' },
  { id: 'm-rangehills', name: 'Range Hills Metro', category: 'metro', coordinates: [73.862, 18.552], note: 'Purple Line Operational' },
  { id: 'm-shivajinagar', name: 'Shivajinagar Metro', category: 'metro', coordinates: [73.8496, 18.5321], note: 'Interchange Operational' },
  { id: 'm-civilcourt', name: 'Civil Court Metro', category: 'metro', coordinates: [73.856, 18.524], note: 'Line 1 & 2 Interchange' },
  { id: 'm-budhwar', name: 'Budhwar Peth Metro', category: 'metro', coordinates: [73.857, 18.518], note: 'Purple Line Operational' },
  { id: 'm-mandai', name: 'Mandai Metro', category: 'metro', coordinates: [73.858, 18.513], note: 'Purple Line Operational' },
  { id: 'm-swargate', name: 'Swargate Metro', category: 'metro', coordinates: [73.859, 18.501], note: 'Purple Line Terminal' },
  { id: 'm-vanaz', name: 'Vanaz Metro', category: 'metro', coordinates: [73.808, 18.507], note: 'Aqua Line Terminal' },
  { id: 'm-anand', name: 'Anand Nagar Metro', category: 'metro', coordinates: [73.815, 18.51], note: 'Aqua Line Operational' },
  { id: 'm-ideal', name: 'Ideal Colony Metro', category: 'metro', coordinates: [73.822, 18.515], note: 'Aqua Line Operational' },
  { id: 'm-nalstop', name: 'Nal Stop Metro', category: 'metro', coordinates: [73.83, 18.518], note: 'Aqua Line Operational' },
  { id: 'm-garware', name: 'Garware College Metro', category: 'metro', coordinates: [73.838, 18.52], note: 'Aqua Line Operational' },
  { id: 'm-deccan', name: 'Deccan Gymkhana Metro', category: 'metro', coordinates: [73.842, 18.519], note: 'Aqua Line Operational' },
  { id: 'm-pmc', name: 'PMC Bhavan Metro', category: 'metro', coordinates: [73.8535, 18.5227], note: 'Aqua Line Operational' },
  { id: 'm-rubyhall', name: 'Ruby Hall Clinic Metro', category: 'metro', coordinates: [73.878, 18.531], note: 'Aqua Line Operational' },
  { id: 'm-bundgarden', name: 'Bund Garden Metro', category: 'metro', coordinates: [73.884, 18.534], note: 'Aqua Line Operational' },
  { id: 'm-yerawada', name: 'Yerawada Metro', category: 'metro', coordinates: [73.885, 18.551], note: 'Aqua Line Operational' },
  { id: 'm-kalyani', name: 'Kalyani Nagar Metro', category: 'metro', coordinates: [73.903, 18.545], note: 'Aqua Line Operational' },
  { id: 'm-ramwadi', name: 'Ramwadi Metro', category: 'metro', coordinates: [73.915, 18.55], note: 'Aqua Line Operational' },

  // Upcoming Metro Line 3 (Hinjewadi – Shivajinagar)
  { id: 'um-p1', name: 'Hinjewadi Phase 1 (Line 3)', category: 'upcoming_metro', coordinates: [73.7389, 18.5913], note: 'Upcoming Metro Line 3' },
  { id: 'um-p2', name: 'Hinjewadi Phase 2 (Line 3)', category: 'upcoming_metro', coordinates: [73.728, 18.598], note: 'Upcoming Metro Line 3' },
  { id: 'um-p3', name: 'Hinjewadi Phase 3 (Line 3)', category: 'upcoming_metro', coordinates: [73.688, 18.601], note: 'Upcoming Metro Line 3' },
  { id: 'um-wakad', name: 'Wakad (Line 3)', category: 'upcoming_metro', coordinates: [73.762, 18.598], note: 'Upcoming Metro Line 3' },
  { id: 'um-balewadi', name: 'Balewadi (Line 3)', category: 'upcoming_metro', coordinates: [73.768, 18.574], note: 'Upcoming Metro Line 3' },
  { id: 'um-baner', name: 'Baner (Line 3)', category: 'upcoming_metro', coordinates: [73.789, 18.559], note: 'Upcoming Metro Line 3' },
  { id: 'um-chat', name: 'Chatushrungi (Line 3)', category: 'upcoming_metro', coordinates: [73.825, 18.542], note: 'Upcoming Metro Line 3' },

  // Top Hospitals
  { id: 'h-ruby', name: 'Ruby Hall Clinic', category: 'hospital', coordinates: [73.8778, 18.5316], note: 'Tertiary Hospital · Central Pune' },
  { id: 'h-jehangir', name: 'Jehangir Hospital', category: 'hospital', coordinates: [73.8772, 18.5298], note: 'Tertiary Hospital · Bund Garden' },
  { id: 'h-dmh', name: 'Deenanath Mangeshkar Hospital', category: 'hospital', coordinates: [73.8207, 18.5046], note: 'Tertiary Hospital · Erandwane' },
  { id: 'h-sahyadri', name: 'Sahyadri Hospital (Deccan)', category: 'hospital', coordinates: [73.8377, 18.5145], note: 'Multi-Specialty · Deccan' },
  { id: 'h-columbia', name: 'Manipal / Columbia Asia (Kharadi)', category: 'hospital', coordinates: [73.9461, 18.5517], note: 'Multi-Specialty · Kharadi' },
  { id: 'h-medipoint', name: 'Medipoint Hospital (Aundh)', category: 'hospital', coordinates: [73.8074, 18.5641], note: 'Hospital · Aundh' },

  // Top Schools & Universities
  { id: 's-symbiosis', name: 'Symbiosis (Viman Nagar)', category: 'school', coordinates: [73.9118, 18.567], note: 'Higher Education · Viman Nagar' },
  { id: 's-loyola', name: 'Loyola High School', category: 'school', coordinates: [73.841, 18.5172], note: 'School · Pashan / Deccan' },
  { id: 's-stmary', name: "St. Mary's School", category: 'school', coordinates: [73.852, 18.521], note: 'School · Camp' },
  { id: 's-bishops', name: "Bishop's School", category: 'school', coordinates: [73.8735, 18.5185], note: 'School · Camp / Kalyani' },
  { id: 's-fc', name: 'Fergusson College', category: 'school', coordinates: [73.8398, 18.5212], note: 'College · Shivajinagar' },
  { id: 's-iiser', name: 'IISER Pune', category: 'school', coordinates: [73.8285, 18.5423], note: 'Research Institute · Pashan' },

  // Major IT Parks
  { id: 'it-hinj', name: 'Rajiv Gandhi Infotech Park (Hinjewadi)', category: 'it_park', coordinates: [73.7389, 18.5913], note: 'West Pune IT Anchor' },
  { id: 'it-eon', name: 'Kharadi EON IT Park / WTC', category: 'it_park', coordinates: [73.953, 18.551], note: 'East Pune IT Anchor' },
  { id: 'it-magar', name: 'Magarpatta Cybercity', category: 'it_park', coordinates: [73.928, 18.515], note: 'South-East IT Township' },
  { id: 'it-baner', name: 'Baner IT Hub', category: 'it_park', coordinates: [73.778, 18.567], note: 'Baner–Balewadi Corridor' },

  // Major Transport Hubs & Commercial Malls
  { id: 'hub-airport', name: 'Pune Airport (Lohegaon)', category: 'hub_mall', coordinates: [73.9089, 18.5793], note: 'Aviation Hub' },
  { id: 'hub-rail', name: 'Pune Railway Station', category: 'hub_mall', coordinates: [73.8744, 18.5289], note: 'Central Rail Terminal' },
  { id: 'mall-phoenix', name: 'Phoenix Marketcity (Viman Nagar)', category: 'hub_mall', coordinates: [73.917, 18.561], note: 'Commercial Mall' },
  { id: 'mall-seasons', name: 'Seasons Mall (Magarpatta)', category: 'hub_mall', coordinates: [73.927, 18.513], note: 'Commercial Mall' },
  { id: 'mall-pavillion', name: 'Pavillion Mall (SB Road)', category: 'hub_mall', coordinates: [73.829, 18.536], note: 'Commercial Mall' },
  { id: 'mall-xion', name: 'Xion Mall (Hinjewadi)', category: 'hub_mall', coordinates: [73.718, 18.598], note: 'Commercial Mall' },
];

export function buildAmenitiesGeoJson(
  enabledCategories: Record<AmenityCategory, boolean>
): GeoJSON.FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: PUNE_AMENITIES.filter((a) => enabledCategories[a.category]).map((a) => ({
      type: 'Feature' as const,
      properties: {
        id: a.id,
        name: a.name,
        category: a.category,
        note: a.note,
      },
      geometry: {
        type: 'Point' as const,
        coordinates: a.coordinates,
      },
    })),
  };
}
