import { AppRegistry, FocusScope, Text, View } from '@ps5-react/core';

function StubApp() {
  return (
    <FocusScope>
      <View
        style={{
          width: 1920,
          height: 1080,
          backgroundColor: '#041224',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 18,
        }}
      >
        <View
          style={{
            paddingHorizontal: 22,
            paddingVertical: 8,
            borderRadius: 999,
            backgroundColor: '#0c2d4d',
            borderWidth: 1,
            borderColor: '#38bdf866',
          }}
        >
          <Text style={{ fontSize: 18, color: '#38bdf8' }}>STASH TEST PACKAGE</Text>
        </View>
        <Text style={{ fontSize: 48, color: '#f8fafc' }}>Empty Test Stub Ready</Text>
        <Text style={{ fontSize: 22, color: '#94a3b8' }}>
          Press PS button to return to Home Screen.
        </Text>
      </View>
    </FocusScope>
  );
}

AppRegistry.registerComponent('stub-template', () => StubApp);
