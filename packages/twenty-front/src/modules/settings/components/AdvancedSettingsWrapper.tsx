import { AdvancedSettingsContentWrapperWithDot } from '@/settings/components/AdvancedSettingsContentWrapperWithDot';
import { ADVANCED_SETTINGS_ANIMATION_DURATION } from '@/settings/constants/AdvancedSettingsAnimationDurations';
import { isAdvancedModeEnabledState } from '@/ui/navigation/navigation-drawer/states/isAdvancedModeEnabledState';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';
import { AnimatedExpandableContainer } from 'twenty-ui/primitives/layout';

import styles from './AdvancedSettingsWrapper.module.css';

type DotPosition = 'top' | 'centered';

type AdvancedSettingsWrapperProps = {
  children: React.ReactNode;
  animationDimension?: 'width' | 'height';
  hideDot?: boolean;
  dotPosition?: DotPosition;
};

export const AdvancedSettingsWrapper = ({
  children,
  hideDot = false,
  dotPosition = 'centered',
  animationDimension = 'height',
}: AdvancedSettingsWrapperProps) => {
  const isAdvancedModeEnabled = useAtomStateValue(isAdvancedModeEnabledState);

  return (
    <div className={styles.container}>
      <AnimatedExpandableContainer
        isExpanded={isAdvancedModeEnabled}
        dimension={animationDimension}
        animationDurations={ADVANCED_SETTINGS_ANIMATION_DURATION}
        mode="scroll-height"
        containAnimation={false}
      >
        <AdvancedSettingsContentWrapperWithDot
          hideDot={hideDot}
          dotPosition={dotPosition}
        >
          <div className={styles.content}>{children}</div>
        </AdvancedSettingsContentWrapperWithDot>
      </AnimatedExpandableContainer>
    </div>
  );
};
