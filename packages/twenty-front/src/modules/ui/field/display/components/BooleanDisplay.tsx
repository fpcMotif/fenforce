import { styled } from '@linaria/react';
import { t } from '@lingui/core/macro';
import { IconCheck, IconX } from 'twenty-ui/icon';
import { isDefined } from 'twenty-shared/utils';
const iconSizeSm = 14;

const StyledBooleanFieldValue = styled.div`
  margin-left: 4px;
`;

type BooleanDisplayProps = {
  value: boolean | null | undefined;
};

const StyledContainer = styled.div`
  align-items: center;
  display: flex;
  height: 20px;
`;

export const BooleanDisplay = ({ value }: BooleanDisplayProps) => {
  if (!isDefined(value)) {
    return <StyledContainer />;
  }

  const isTrue = value === true;

  return (
    <StyledContainer>
      {isTrue ? <IconCheck size={iconSizeSm} /> : <IconX size={iconSizeSm} />}
      <StyledBooleanFieldValue>
        {isTrue ? t`True` : t`False`}
      </StyledBooleanFieldValue>
    </StyledContainer>
  );
};
