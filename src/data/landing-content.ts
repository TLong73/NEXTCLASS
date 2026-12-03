export type LandingReview = {
  name: string;
  subject: string;
  schoolOrClass: string;
  quote: string;
  imageUrl?: string;
  chatPreview: {
    sender: string;
    message: string;
    reply: string;
    time: string;
  };
};

export type LandingShowcase = {
  src: string;
  alt: string;
};

export const COMPARE_ROWS = [
  {
    task: "Quản lý lớp",
    old: "Ghi chép rời rạc, đổi giờ dạy hay thêm học sinh mới dễ nhầm",
    next: "Xếp lịch trực quan, quản lý danh sách từng lớp gọn gàng",
  },
  {
    task: "Điểm danh",
    old: "Tích sổ giấy và gõ vào Excel",
    next: "Thao tác trên điện thoại,laptop tại lớp",
  },
  {
    icon: "excused",
    task: "Nghỉ phép, học bù",
    old: "Ghi nháp bên lề, cuối tháng dễ tính sai buổi",
    next: "Tự động tính toán số buổi học thực tế",
  },
  {
    icon: "grade",
    task: "Chấm bài",
    old: "Chấm tay, tính điểm mất thời gian",
    next: "Học sinh tự điền kết quả vào link bài tập sẽ biết ngay điểm và lỗi sai ",
  },
  {
    icon: "report",
    task: "Báo điểm",
    old: "Chụp ảnh bài rồi nhắn từng phụ huynh ",
    next: "Xuất phiếu báo điểm, nhận xét nhanh gọn",
  },
  {
    icon: "qr",
    task: "Học phí",
    old: "Tự tính từng phụ huynh, gửi số tài khoản dễ nhầm",
    next: "Xuất phiếu học phí kèm mã QR đúng số tiền từng em",
  },
  {
    icon: "qr",
    task: "Theo dõi",
    old: "Dò sao kê thủ công, không nhớ em nào còn nợ tháng trước",
    next: "Bảng theo dõi khoa học, tra cứu lịch sử dễ dàng",
  },
] as const;

export const JOURNEY_STEPS = [
  {
    index: "01",
    icon: "preview",
    title: "Xem lớp học mẫu (2 phút)",
    text: "Nhập tên thầy/cô và môn dạy để trải nghiệm ngay giao diện điểm danh, chấm bài và xuất phiếu Zalo mà không cần tạo tài khoản.",
  },
  {
    index: "02",
    icon: "trial",
    title: "Dùng thử 7 ngày trên lớp thật",
    text: "Trải nghiệm miễn phí trên chính danh sách học sinh thật của thầy/cô với tên miền phụ tengv.nextclass.vn.",
  },
  {
    index: "03",
    icon: "domain",
    title: "Ký hợp đồng năm học & nhận tên miền .vn",
    text: "Chỉ thanh toán khi thực sự hài lòng. Giữ nguyên 100% dữ liệu 7 ngày dùng thử và kích hoạt tên miền riêng.",
  },
] as const;

export const PLUS_FEATURES = [
  "Tên miền phụ miễn phí tengv.nextclass.vn",
  "Quản lý tối đa 2 lớp (80 học sinh)",
  "Điểm danh 4 trạng thái & quản lý ca học",
  "Tự động khấu trừ nghỉ có phép & học bù",
  "Xuất & copy thiệp VietQR gửi Zalo 1 chạm",
  "Dùng thử 7 ngày miễn phí trên lớp thật",
] as const;

export const PRO_FEATURES = [
  "Tặng miễn phí tên miền riêng .vn năm đầu (vd: toanthayhung.vn)",
  "Không giới hạn số lớp (tối đa 250 học sinh)",
  "Đầy đủ toàn bộ tính năng của gói Plus",
  "Chấm phiếu trả lời 3 phần chuẩn GDPT 2026 (tổng 10 điểm)",
  "Tự động tính điểm lũy tiến câu Đúng/Sai",
  "Xuất & copy Phiếu báo kết quả ảnh gửi Zalo 1 chạm",
] as const;

export const LANDING_REVIEWS: LandingReview[] = [
  {
    name: "Thầy Hùng",
    subject: "Toán",
    schoolOrClass: "Toán THPT (65 HS)",
    quote: "Tối qua điểm danh 32 em xong, copy thiệp học phí dán Zalo là xong. Đỡ ngồi cộng Excel.",
    chatPreview: {
      sender: "Phụ huynh Khang",
      message: "Thầy ơi, em Khang tháng này đi đủ buổi không ạ?",
      reply: "Em đi 8 buổi. Thầy gửi phiếu chuyên cần và mã chuyển khoản ngay đây.",
      time: "21:14",
    },
  },
  {
    name: "Cô Lan",
    subject: "Vật lý",
    schoolOrClass: "Vật lý 11 (40 HS)",
    quote: "Chấm 12 câu trắc nghiệm là có điểm. Phụ huynh nhận ảnh phiếu, không phải tải app.",
    chatPreview: {
      sender: "Phụ huynh Hân",
      message: "Cô gửi giúp mẹ điểm bài khảo sát với ạ.",
      reply: "Em được 9,25. Cô gửi ảnh phiếu, mẹ xem trên Zalo là được.",
      time: "20:02",
    },
  },
  {
    name: "Thầy Nam",
    subject: "Hóa học",
    schoolOrClass: "Hóa học 12 (28 HS)",
    quote: "Em nghỉ có phép không bị tính buổi. Hôm học bù cũng không thu thêm. Sổ giấy hay nhầm chỗ này.",
    chatPreview: {
      sender: "Phụ huynh Phúc",
      message: "Em tuần trước xin nghỉ có phép, buổi học bù có bị tính thêm không thầy?",
      reply: "Không tính thêm. Nghỉ có phép được học bù, buổi bù không thu.",
      time: "19:41",
    },
  },
];

export const HOME_FAQS = [
  {
    question: "Phụ huynh có phải tải app hay tạo tài khoản không?",
    answer: "Không. Thầy cô gửi ảnh phiếu điểm và thiệp học phí qua Zalo. Phụ huynh mở tin nhắn là xem được.",
  },
  {
    question: "Thầy cô có phải gõ lại đề thi hay công thức Toán lên web không?",
    answer: "Không. Đề PDF hoặc ảnh vẫn gửi nhóm Zalo như cũ. Học sinh chỉ tô đáp án trên phiếu điện tử.",
  },
  {
    question: "Quy tắc tính buổi nghỉ có phép và học bù hoạt động thế nào?",
    answer: "Nghỉ có phép không thu tiền, được học bù. Buổi học bù không thu thêm. Nghỉ không phép vẫn tính tiền.",
  },
  {
    question: "Dữ liệu học sinh của lớp có được bảo mật riêng biệt không?",
    answer: "Có. Mỗi cơ sở một tài khoản, dữ liệu tách riêng. Phụ huynh chỉ nhận phiếu của con qua Zalo.",
  },
  {
    question: "Sau 7 ngày dùng thử, nếu ký hợp đồng có phải nhập lại dữ liệu không?",
    answer: "Không. Ký hợp đồng rồi dữ liệu 7 ngày dùng thử giữ nguyên. Tên miền .vn trỏ vào tài khoản cũ.",
  },
  {
    question: "Gói Plus và gói Pro khác nhau điểm nào quan trọng nhất?",
    answer:
      "Plus lo điểm danh và học phí, tối đa 2 lớp. Pro thêm chấm phiếu 3 phần và phiếu báo điểm, không giới hạn lớp, tặng tên miền .vn năm đầu.",
  },
] as const;

export const LANDING_SHOWCASE: LandingShowcase[] = [
  { src: "/images/showcase/phieu-diem.svg", alt: "Phiếu báo điểm trên điện thoại" },
  { src: "/images/showcase/hoc-phi.svg", alt: "Thiệp chuyên cần và chi phí" },
];
