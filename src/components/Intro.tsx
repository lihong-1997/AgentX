import {Text, Box, useApp, useInput} from "ink";
import {LOGO} from "../logo";
import {VERSION} from "../version";

const SLOGAN = "Your cross-platform AI agent terminal";

export default function Intro() {
  const {exit} = useApp();

  useInput(() => {
    exit();
  });

  return (
    <Box flexDirection="column" alignItems="center" padding={1}>
      <Text color="magenta" bold>
        {LOGO}
      </Text>
      <Box marginTop={1}>
        <Text color="cyan">
          {SLOGAN}
        </Text>
      </Box>
      <Text dimColor>v{VERSION}</Text>
      <Box marginTop={1}>
        <Text dimColor>Press any key to exit…</Text>
      </Box>
    </Box>
  );
}
