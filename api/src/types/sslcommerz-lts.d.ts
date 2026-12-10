/**
 * `sslcommerz-lts` ships no type declarations. Only the members used by the
 * payment module are declared here.
 */
declare module "sslcommerz-lts" {
  export interface SslCommerzInitResponse {
    status?: string;
    GatewayPageURL?: string;
    failedreason?: string;
    [key: string]: unknown;
  }

  export interface SslCommerzValidationResponse {
    status?: string;
    tran_id?: string;
    val_id?: string;
    amount?: string;
    currency?: string;
    [key: string]: unknown;
  }

  export default class SSLCommerzPayment {
    constructor(storeId: string, storePassword: string, live?: boolean);
    init(data: Record<string, unknown>): Promise<SslCommerzInitResponse>;
    validate(data: { val_id: string }): Promise<SslCommerzValidationResponse>;
  }
}
