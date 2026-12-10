import { useState, useCallback } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import LoginScreen from './src/screens/LoginScreen';
import { StudentSession } from './src/StudentSession';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import ExploreScreen from './src/screens/ExploreScreen';
import WishlistScreen from './src/screens/WishlistScreen';
import ResultScreen from './src/screens/ResultScreen';
import ProfileScreen from './src/screens/ProfileScreen';
import { Globe, PasteClipboard, CheckCircle, User } from 'iconoir-react-native';

const Tab = createBottomTabNavigator();

export default function App() {
  // An empty token shows the login screen. After login, tab tracks the visible student screen.
  const [token, setToken] = useState('');
  const [tab, setTab] = useState('Explore');

  // Return to login and reset the starting tab for the next student.
  const endSession = useCallback(() => {
    setToken('');
    setTab('Explore');
  }, []);
  return (
    <SafeAreaProvider>
      {!token ? (
        <LoginScreen onLogin={setToken} />
      ) : (
        <StudentSession token={token} endSession={endSession} tab={tab}>
          <NavigationContainer
            onStateChange={state => {
              if (state) setTab(state.routes[state.index].name);
            }}
          >
            <Tab.Navigator>
              <Tab.Screen
                name="Explore"
                component={ExploreScreen}
                options={{
                  headerShown: false,
                  tabBarIcon: ({ color, size }) => <Globe color={color} width={size} height={size} />,
                }}
              />
              <Tab.Screen
                name="Wishlist"
                component={WishlistScreen}
                options={{
                  headerShown: false,
                  tabBarIcon: ({ color, size }) => (
                    <PasteClipboard color={color} width={size} height={size} />
                  ),
                }}
              />
              <Tab.Screen
                name="Result"
                component={ResultScreen}
                options={{
                  headerShown: false,
                  tabBarIcon: ({ color, size }) => (
                    <CheckCircle color={color} width={size} height={size} />
                  ),
                }}
              />
              <Tab.Screen
                name="Profile"
                component={ProfileScreen}
                options={{
                  headerShown: false,
                  tabBarIcon: ({ color, size }) => <User color={color} width={size} height={size} />,
                }}
              />
            </Tab.Navigator>
          </NavigationContainer>
        </StudentSession>
      )}
    </SafeAreaProvider>
  );
}
