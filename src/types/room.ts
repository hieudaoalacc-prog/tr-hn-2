export interface Room {
  id: string;
  code: string;
  addr: string;
  dist: string;
  type: string;
  price: number;
  area: string;
  beds: string;
  wash: string;
  ev: '' | 'y' | 'n';
  pet: '' | 'y' | 'n';
  fur: string[];
  ut: string[];
  fee: string;
  desc: string;
  imgs: string[];
  vid?: string;
  ok: boolean;
  createdAt?: number;
}

export type RoomInput = Omit<Room, 'id' | 'createdAt'>;

export interface AuthState {
  admin: boolean;
  username: string | null;
  setupRequired: boolean;
}

export const TEL = '0962971242';
export const ADMIN_USERNAME = 'admin-moithue';

export const TYPES = ['Khép kín', 'Nguyên căn', 'Mặt bằng', 'Văn phòng'] as const;

export const DISTS = [
  'Ba Đình',
  'Hoàn Kiếm',
  'Hai Bà Trưng',
  'Đống Đa',
  'Tây Hồ',
  'Cầu Giấy',
  'Thanh Xuân',
  'Hoàng Mai',
  'Long Biên',
  'Nam Từ Liêm',
  'Bắc Từ Liêm',
  'Hà Đông',
  'Sơn Tây',
  'Sóc Sơn',
  'Đông Anh',
  'Gia Lâm',
  'Thanh Trì',
  'Hoài Đức',
  'Đan Phượng',
  'Thạch Thất',
  'Quốc Oai',
  'Chương Mỹ',
  'Thanh Oai',
  'Thường Tín',
  'Phú Xuyên',
  'Ứng Hòa',
  'Mỹ Đức',
  'Mê Linh',
  'Ba Vì',
  'Phúc Thọ',
] as const;

export const BEDS = ['Studio', '1 ngủ', '2 ngủ', '3 ngủ trở lên'] as const;

export const WASH = ['Máy giặt riêng', 'Máy giặt chung', 'Không có máy giặt'] as const;

export const FUR = [
  'Ban công',
  'Cửa sổ',
  'Điều hòa',
  'Tủ lạnh',
  'Bình nóng lạnh',
  'Bàn bếp',
  'Tủ bếp',
  'Hút mùi',
  'Giường',
  'Tủ quần áo',
  'Bàn làm việc',
  'Tivi',
] as const;

export const UT = [
  'Thang máy',
  'Thang thoát hiểm',
  'Bảo vệ',
  'Khóa vân tay',
  'Camera an ninh',
  'Chỗ để xe',
  'Chỗ sạc xe điện',
  'Sân phơi',
  'Wifi',
  'Giờ giấc tự do',
  'Không chung chủ',
  'PCCC',
] as const;

export const INITIAL_ROOMS: Room[] = [
  {
    id: 'mt-sample-1',
    code: 'MT-108',
    addr: 'Ngõ 68 Quan Hoa, phố Nguyễn Khánh Toàn',
    dist: 'Cầu Giấy',
    type: 'Khép kín',
    price: 4800000,
    area: '30',
    beds: 'Studio',
    wash: 'Máy giặt riêng',
    ev: 'y',
    pet: 'n',
    fur: ['Ban công', 'Cửa sổ', 'Điều hòa', 'Tủ lạnh', 'Bình nóng lạnh', 'Bàn bếp', 'Giường', 'Tủ quần áo'],
    ut: ['Thang máy', 'Khóa vân tay', 'Camera an ninh', 'Chỗ để xe', 'Chỗ sạc xe điện', 'Giờ giấc tự do', 'Không chung chủ', 'PCCC'],
    fee: 'Điện 3.800đ/số, nước 100k/người, dịch vụ chung 150k/phòng, cọc 1 tháng',
    desc: 'Phòng studio ban công rộng đón nắng sáng, tách bếp nấu ăn gọn gàng. Ngõ thông thoáng gần công viên Nghĩa Đô, di chuyển thuận tiện ra Cầu Giấy, Đào Tấn.',
    imgs: [
      '/src/assets/images/room_studio_sunlit_1797495809364.jpg',
      '/src/assets/images/room_bath_balcony_1797495810902.jpg',
    ],
    ok: true,
    createdAt: 1797495000000,
  },
  {
    id: 'mt-sample-2',
    code: 'MT-215',
    addr: 'Phố Chùa Láng, gần Đại học Ngoại Thương',
    dist: 'Đống Đa',
    type: 'Khép kín',
    price: 5500000,
    area: '35',
    beds: '1 ngủ',
    wash: 'Máy giặt chung',
    ev: 'y',
    pet: 'y',
    fur: ['Cửa sổ', 'Điều hòa', 'Tủ lạnh', 'Bình nóng lạnh', 'Bàn bếp', 'Tủ bếp', 'Hút mùi', 'Giường', 'Tủ quần áo'],
    ut: ['Thang máy', 'Thang thoát hiểm', 'Khóa vân tay', 'Camera an ninh', 'Chỗ để xe', 'Wifi', 'Giờ giấc tự do', 'Không chung chủ'],
    fee: 'Điện 3.800đ/số, nước 100k/người, wifi 100k/phòng, cọc 1 tháng',
    desc: 'Căn duplex gác xép trần cao thoáng, cửa sổ kính lớn nhiều ánh sáng tự nhiên. Khu vực an ninh tốt, cho nuôi thú cưng nhỏ gọn và có chỗ sạc xe điện tầng 1.',
    imgs: ['/src/assets/images/room_duplex_loft_1797495807870.jpg'],
    ok: true,
    createdAt: 1797494000000,
  },
  {
    id: 'mt-sample-3',
    code: 'MT-304',
    addr: 'Phố Trích Sài, ven Hồ Tây',
    dist: 'Tây Hồ',
    type: 'Khép kín',
    price: 7200000,
    area: '45',
    beds: '1 ngủ',
    wash: 'Máy giặt riêng',
    ev: 'n',
    pet: 'n',
    fur: ['Ban công', 'Cửa sổ', 'Điều hòa', 'Tủ lạnh', 'Bình nóng lạnh', 'Bàn bếp', 'Tủ bếp', 'Hút mùi', 'Giường', 'Tủ quần áo', 'Bàn làm việc'],
    ut: ['Thang máy', 'Bảo vệ', 'Khóa vân tay', 'Camera an ninh', 'Chỗ để xe', 'Giờ giấc tự do', 'Không chung chủ', 'PCCC'],
    fee: 'Điện 4.000đ/số, nước 100k/người, dọn vệ sinh hành lang 2 lần/tuần',
    desc: 'Căn hộ 1 phòng ngủ tách biệt phòng khách, nội thất gỗ sồi sạch sẽ, cách mặt Hồ Tây 100m. Có ban công riêng đặt máy giặt, phù hợp người đi làm hoặc cặp đôi.',
    imgs: [
      '/src/assets/images/room_one_bedroom_living_1797495810363.jpg',
      '/src/assets/images/room_bath_balcony_1797495810902.jpg',
    ],
    ok: true,
    createdAt: 1797493000000,
  },
];

export function isValidMediaRef(value: string): boolean {
  if (typeof value !== 'string') return false;
  if (/^[0-9a-f]{32}$/.test(value)) return true;
  if (/^\/src\/assets\/images\/[a-zA-Z0-9._-]+$/.test(value)) return true;
  return false;
}

/**
 * Ảnh được lưu trong bucket public `room-media` của Supabase.
 * Trình duyệt tải thẳng từ Supabase: nhanh hơn (không qua serverless
 * function) và không phụ thuộc vào đường dẫn /api/blob.
 */
const SUPABASE_MEDIA_BASE = (
  (import.meta.env.VITE_SUPABASE_URL as string | undefined) ||
  'https://hkjvqanjrnbeidhksfyp.supabase.co'
).replace(/\/+$/, '');

export function resolveMediaUrl(value: string): string {
  if (/^[0-9a-f]{32}$/.test(value)) {
    return `${SUPABASE_MEDIA_BASE}/storage/v1/object/public/room-media/${value}`;
  }
  if (/^\/src\/assets\/images\/[a-zA-Z0-9._-]+$/.test(value)) return value;
  return '';
}
