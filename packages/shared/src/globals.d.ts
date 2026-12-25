// URL có sẵn ở cả Node lẫn trình duyệt. packages/shared không nạp lib DOM hay @types/node
// (để không lỡ dùng API riêng của một phía), nên khai báo tối thiểu phần đang dùng.
// File này chỉ thuộc tsconfig của shared; web và api dùng kiểu URL đầy đủ của chúng.
declare class URL {
    constructor(url: string, base?: string);
    readonly origin: string;
    readonly pathname: string;
    readonly search: string;
    readonly hash: string;
}
