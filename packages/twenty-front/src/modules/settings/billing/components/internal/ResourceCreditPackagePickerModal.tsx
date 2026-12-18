import { AnimatedFormattedNumber } from '@/settings/billing/components/internal/AnimatedFormattedNumber';
import { BILLING_MODAL_IDS } from '@/settings/billing/constants/BillingModalIds';
import { DialogInstance } from '@/ui/layout/dialog/components/DialogInstance';
import { t } from '@lingui/core/macro';
import { AnimatePresence, motion } from 'framer-motion';
import { type ElementType, type ReactNode, type ComponentProps } from 'react';
import { isDefined } from 'twenty-shared/utils';
import { Section } from 'twenty-ui/components';
import { OverflowingTextWithTooltip } from 'twenty-ui/primitives/typography';
import {
  IconCoins,
  IconHistory,
  IconRefreshDot,
  IconSparkles,
} from 'twenty-ui/icon';
import { Button, Slider } from 'twenty-ui/primitives/input';
import { Dialog } from 'twenty-ui/primitives/surfaces';
import { themeCssVariables, useTheme } from 'twenty-ui/theme';
import { clsx } from 'clsx';

import styles from './ResourceCreditPackagePickerModal.module.css';

const PACKAGE_SUMMARY_ROW_HEIGHT = 24;
const PACKAGE_SUMMARY_ROW_GAP = 4;
type StyledCenteredTitleProps = ComponentProps<'div'>;
const StyledCenteredTitle = ({
  className,
  ...props
}: StyledCenteredTitleProps) => (
  <div
    className={clsx(styles.centeredTitle, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledSectionContainerProps = ComponentProps<'div'>;
const StyledSectionContainer = ({
  className,
  ...props
}: StyledSectionContainerProps) => (
  <div
    className={clsx(styles.sectionContainer, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledPackageCardProps = ComponentProps<'div'>;
const StyledPackageCard = ({ className, ...props }: StyledPackageCardProps) => (
  <div
    className={clsx(styles.packageCard, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledPackageHeaderProps = ComponentProps<'div'>;
const StyledPackageHeader = ({
  className,
  ...props
}: StyledPackageHeaderProps) => (
  <div
    className={clsx(styles.packageHeader, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledPackageHeaderRowProps = ComponentProps<'div'>;
const StyledPackageHeaderRow = ({
  className,
  ...props
}: StyledPackageHeaderRowProps) => (
  <div
    className={clsx(styles.packageHeaderRow, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledPackageHeaderTitleProps = ComponentProps<'div'>;
const StyledPackageHeaderTitle = ({
  className,
  ...props
}: StyledPackageHeaderTitleProps) => (
  <div
    className={clsx(styles.packageHeaderTitle, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledPackageCreditAmountProps = ComponentProps<'span'>;
const StyledPackageCreditAmount = ({
  className,
  ...props
}: StyledPackageCreditAmountProps) => (
  <span
    className={clsx(styles.packageCreditAmount, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledPackagePriceProps = ComponentProps<'span'>;
const StyledPackagePrice = ({
  className,
  ...props
}: StyledPackagePriceProps) => (
  <span
    className={clsx(styles.packagePrice, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledPackageDetailsProps = ComponentProps<'div'>;
const StyledPackageDetails = ({
  className,
  ...props
}: StyledPackageDetailsProps) => (
  <div
    className={clsx(styles.packageDetails, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledPackageDividerProps = ComponentProps<'div'>;
const StyledPackageDivider = ({
  className,
  ...props
}: StyledPackageDividerProps) => (
  <div
    className={clsx(styles.packageDivider, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledPackageSummaryRowsProps = ComponentProps<'div'>;
const StyledPackageSummaryRows = ({
  className,
  ...props
}: StyledPackageSummaryRowsProps) => (
  <div
    className={clsx(styles.packageSummaryRows, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledPackageSummaryRowProps = ComponentProps<'div'>;
const StyledPackageSummaryRow = ({
  className,
  ...props
}: StyledPackageSummaryRowProps) => (
  <div
    className={clsx(styles.packageSummaryRow, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);

const StyledAnimatedPackageSummaryRow = motion.create(StyledPackageSummaryRow);
type StyledPackageSummaryLabelProps = ComponentProps<'div'>;
const StyledPackageSummaryLabel = ({
  className,
  ...props
}: StyledPackageSummaryLabelProps) => (
  <div
    className={clsx(styles.packageSummaryLabel, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledPackageSummaryLabelTextProps = ComponentProps<'div'>;
const StyledPackageSummaryLabelText = ({
  className,
  ...props
}: StyledPackageSummaryLabelTextProps) => (
  <div
    className={clsx(styles.packageSummaryLabelText, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledPackageSummaryValueProps = ComponentProps<'div'>;
const StyledPackageSummaryValue = ({
  className,
  ...props
}: StyledPackageSummaryValueProps) => (
  <div
    className={clsx(styles.packageSummaryValue, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledMutedTextProps = ComponentProps<'span'>;
const StyledMutedText = ({ className, ...props }: StyledMutedTextProps) => (
  <span
    className={clsx(styles.mutedText, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledAmountWithUnitProps = ComponentProps<'span'>;
const StyledAmountWithUnit = ({
  className,
  ...props
}: StyledAmountWithUnitProps) => (
  <span
    className={clsx(styles.amountWithUnit, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledCurrentValueTextProps = ComponentProps<'span'>;
const StyledCurrentValueText = ({
  className,
  ...props
}: StyledCurrentValueTextProps) => (
  <span
    className={clsx(styles.currentValueText, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledModalActionsProps = ComponentProps<'div'>;
const StyledModalActions = ({
  className,
  ...props
}: StyledModalActionsProps) => (
  <div
    className={clsx(styles.modalActions, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledActionSlotProps = ComponentProps<'div'>;
const StyledActionSlot = ({ className, ...props }: StyledActionSlotProps) => (
  <div
    className={clsx(styles.actionSlot, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);

const PackageSummaryLabelText = ({ label }: { label: string }) => (
  <StyledPackageSummaryLabelText>
    <OverflowingTextWithTooltip text={label} />
  </StyledPackageSummaryLabelText>
);

type ResourceCreditPackagePickerModalProps = {
  currentCreditAmountDisplay: string;
  currentCreditPriceDisplay: string;
  formatAnimatedCreditAmount: (value: number) => string;
  formatAnimatedPriceAmount: (value: number) => string;
  formatAnimatedRolloverLimit: (value: number) => string;
  intervalAdjective: string;
  intervalLabel: string;
  isChanged: boolean;
  isConfirmDisabled: boolean;
  isUpdating: boolean;
  newRolloverLimit: number | undefined;
  newRolloverLimitValue: number;
  onCancel: () => void;
  onConfirm: () => void;
  onSliderValueChange: (value: number) => void;
  priceCount: number;
  selectedCreditAmountValue: number;
  selectedPriceAmountValue: number;
  selectedPriceIndex: number;
};

export const ResourceCreditPackagePickerModal = ({
  currentCreditAmountDisplay,
  currentCreditPriceDisplay,
  formatAnimatedCreditAmount,
  formatAnimatedPriceAmount,
  formatAnimatedRolloverLimit,
  intervalAdjective,
  intervalLabel,
  isChanged,
  isConfirmDisabled,
  isUpdating,
  newRolloverLimit,
  newRolloverLimitValue,
  onCancel,
  onConfirm,
  onSliderValueChange,
  priceCount,
  selectedCreditAmountValue,
  selectedPriceAmountValue,
  selectedPriceIndex,
}: ResourceCreditPackagePickerModalProps) => {
  const theme = useTheme();

  const renderPackageSummaryRow = ({
    Icon,
    label,
    value,
  }: {
    Icon: ElementType<{ color?: string; size?: number; stroke?: number }>;
    label: string;
    value: ReactNode;
  }) => (
    <StyledPackageSummaryRow>
      <StyledPackageSummaryLabel>
        <Icon
          size={theme.icon.size.md}
          stroke={theme.icon.stroke.sm}
          color={themeCssVariables.font.color.tertiary}
        />
        <PackageSummaryLabelText label={label} />
      </StyledPackageSummaryLabel>
      <StyledPackageSummaryValue>{value}</StyledPackageSummaryValue>
    </StyledPackageSummaryRow>
  );

  return (
    <DialogInstance
      dialogId={BILLING_MODAL_IDS.creditPackagePicker}
      dismissible={true}
      renderInDocumentBody
    >
      {({ container, backdrop, viewportProps, onKeyDown }) => (
        <Dialog.Popup
          {...{ container, backdrop, viewportProps, onKeyDown }}
          size="md"
          data-globally-prevent-click-outside
          style={{
            padding: 'var(--t-spacing-6)',
            borderRadius: 'var(--t-spacing-1)',
            width: '360px',
          }}
        >
          <StyledCenteredTitle>
            <Dialog.Title>{t`Choose ${intervalAdjective} credits`}</Dialog.Title>
          </StyledCenteredTitle>
          <StyledSectionContainer>
            <Section.Root align="center" color="primary">
              {t`Select the credit package to add to your ${intervalAdjective} bill.`}
            </Section.Root>
          </StyledSectionContainer>
          <StyledPackageCard>
            <StyledPackageHeader>
              <StyledPackageHeaderRow>
                <StyledPackageHeaderTitle>
                  <IconCoins
                    size={theme.icon.size.md}
                    color={themeCssVariables.color.green9}
                  />
                  <StyledPackageCreditAmount>
                    <AnimatedFormattedNumber
                      value={selectedCreditAmountValue}
                      formatValue={formatAnimatedCreditAmount}
                    />{' '}
                    {t`credits`}
                  </StyledPackageCreditAmount>
                </StyledPackageHeaderTitle>
                <StyledPackagePrice>
                  $
                  <AnimatedFormattedNumber
                    value={selectedPriceAmountValue}
                    formatValue={formatAnimatedPriceAmount}
                  />
                  /{intervalLabel}
                </StyledPackagePrice>
              </StyledPackageHeaderRow>
              <Slider.Root
                min={0}
                max={Math.max(1, priceCount - 1)}
                step={1}
                value={selectedPriceIndex}
                onValueChange={onSliderValueChange}
                disabled={isUpdating || priceCount < 2}
                color="success"
              >
                <Slider.Control>
                  <Slider.Track>
                    <Slider.Indicator />
                    <Slider.Thumb aria-label={t`Credit package`} />
                  </Slider.Track>
                </Slider.Control>
              </Slider.Root>
            </StyledPackageHeader>
            <StyledPackageDetails>
              <StyledPackageDivider />
              <StyledPackageSummaryRows>
                {renderPackageSummaryRow({
                  Icon: IconHistory,
                  label: t`Current`,
                  value: (
                    <>
                      <StyledCurrentValueText
                        data-strikethrough={isChanged || undefined}
                      >
                        {t`${currentCreditAmountDisplay} credits `}
                      </StyledCurrentValueText>
                      <StyledMutedText>
                        <StyledCurrentValueText
                          data-strikethrough={isChanged || undefined}
                        >
                          {t`($${currentCreditPriceDisplay}/${intervalLabel})`}
                        </StyledCurrentValueText>
                      </StyledMutedText>
                    </>
                  ),
                })}
                <AnimatePresence initial={false}>
                  {isChanged && (
                    <StyledAnimatedPackageSummaryRow
                      key="new-credit-package-summary-row"
                      initial={{
                        height: 0,
                        marginBottom: 0,
                        opacity: 0,
                        y: -2,
                      }}
                      animate={{
                        height: PACKAGE_SUMMARY_ROW_HEIGHT,
                        marginBottom: PACKAGE_SUMMARY_ROW_GAP,
                        opacity: 1,
                        y: 0,
                      }}
                      exit={{
                        height: 0,
                        marginBottom: 0,
                        opacity: 0,
                        y: -2,
                      }}
                      transition={{
                        duration: theme.animation.duration.fast,
                        ease: 'easeInOut',
                      }}
                    >
                      <StyledPackageSummaryLabel>
                        <IconSparkles
                          size={theme.icon.size.md}
                          stroke={theme.icon.stroke.sm}
                          color={themeCssVariables.font.color.tertiary}
                        />
                        <PackageSummaryLabelText label={t`New credit pack`} />
                      </StyledPackageSummaryLabel>
                      <StyledPackageSummaryValue>
                        <span>
                          $
                          <AnimatedFormattedNumber
                            value={selectedPriceAmountValue}
                            formatValue={formatAnimatedPriceAmount}
                          />
                          {t` per ${intervalLabel}`}
                        </span>
                      </StyledPackageSummaryValue>
                    </StyledAnimatedPackageSummaryRow>
                  )}
                </AnimatePresence>
                {isDefined(newRolloverLimit) &&
                  renderPackageSummaryRow({
                    Icon: IconRefreshDot,
                    label: t`New rollover limit`,
                    value: (
                      <StyledAmountWithUnit>
                        <AnimatedFormattedNumber
                          value={newRolloverLimitValue}
                          formatValue={formatAnimatedRolloverLimit}
                        />
                        <span>{t`credits`}</span>
                      </StyledAmountWithUnit>
                    ),
                  })}
              </StyledPackageSummaryRows>
            </StyledPackageDetails>
          </StyledPackageCard>
          <StyledModalActions>
            <StyledActionSlot>
              <Button
                onClick={onCancel}
                fullWidth
                variant="outline"
              >{t`Cancel`}</Button>
            </StyledActionSlot>
            <StyledActionSlot>
              <Button
                onClick={onConfirm}
                fullWidth
                disabled={isConfirmDisabled}
                variant="solid"
                color="accent"
              >{t`Confirm`}</Button>
            </StyledActionSlot>
          </StyledModalActions>
        </Dialog.Popup>
      )}
    </DialogInstance>
  );
};
