import { type EmailingDomainDriver } from 'src/engine/core-modules/emailing-domain/drivers/types/emailing-domain-driver.type';

export interface BaseDriverConfig {
  driver: EmailingDomainDriver;
}

export interface AwsSesDriverConfig extends BaseDriverConfig {
  driver: typeof EmailingDomainDriver.AWS_SES;
  region: string;
  accountId: string;
  accessKeyId?: string;
  secretAccessKey?: string;
  sessionToken?: string;
}

export interface ResendDriverConfig extends BaseDriverConfig {
  driver: typeof EmailingDomainDriver.RESEND;
  domainRegion?: string;
}
